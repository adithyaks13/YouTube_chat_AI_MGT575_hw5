import { GoogleGenerativeAI } from '@google/generative-ai';
import { CSV_TOOL_DECLARATIONS, GENERATE_IMAGE_DECLARATION } from './csvTools';

const genAI = new GoogleGenerativeAI(process.env.REACT_APP_GEMINI_API_KEY || '');

const MODEL = 'gemini-2.0-flash';

const SEARCH_TOOL = { googleSearch: {} };
const CODE_EXEC_TOOL = { codeExecution: {} };

export const CODE_KEYWORDS = /\b(plot|chart|graph|analyz|statistic|regression|correlat|histogram|visualiz|calculat|compute|run code|write code|execute|pandas|numpy|matplotlib|csv|data)\b/i;

let cachedPrompt = null;

async function loadSystemPrompt() {
  if (cachedPrompt) return cachedPrompt;
  try {
    const res = await fetch('/prompt_chat.txt');
    cachedPrompt = res.ok ? (await res.text()).trim() : '';
  } catch {
    cachedPrompt = '';
  }
  return cachedPrompt;
}

// Yields:
//   { type: 'text', text }           — streaming text chunks
//   { type: 'fullResponse', parts }  — when code was executed; replaces streamed text
//   { type: 'grounding', data }      — Google Search metadata
//
// fullResponse parts: { type: 'text'|'code'|'result'|'image', ... }
//
// useCodeExecution: pass true to use codeExecution tool (CSV/analysis),
//                   false (default) to use googleSearch tool.
// Note: Gemini does not support both tools simultaneously.
// userDisplayName: optional "First Last" so the AI can address the user by name in the first message.
export const streamChat = async function* (history, newMessage, imageParts = [], useCodeExecution = false, userDisplayName = null) {
  let systemInstruction = await loadSystemPrompt();
  if (userDisplayName) {
    systemInstruction += `\n\nThe user you are talking to is ${userDisplayName}. Address them by name in your first message in this conversation.`;
  }
  const tools = useCodeExecution ? [CODE_EXEC_TOOL] : [SEARCH_TOOL];
  const model = genAI.getGenerativeModel({
    model: MODEL,
    tools,
  });

  const baseHistory = history.map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content || '' }],
  }));

  const chatHistory = systemInstruction
    ? [
        {
          role: 'user',
          parts: [{ text: `Follow these instructions in every response:\n\n${systemInstruction}` }],
        },
        { role: 'model', parts: [{ text: "Got it! I'll follow those instructions." }] },
        ...baseHistory,
      ]
    : baseHistory;

  const chat = model.startChat({ history: chatHistory });

  const parts = [
    { text: newMessage },
    ...imageParts.map((img) => ({
      inlineData: { mimeType: img.mimeType || 'image/png', data: img.data },
    })),
  ].filter((p) => p.text !== undefined || p.inlineData !== undefined);

  const result = await chat.sendMessageStream(parts);

  // Stream text chunks for live display
  for await (const chunk of result.stream) {
    const chunkParts = chunk.candidates?.[0]?.content?.parts || [];
    for (const part of chunkParts) {
      if (part.text) yield { type: 'text', text: part.text };
    }
  }

  // After stream: inspect all response parts
  const response = await result.response;
  const allParts = response.candidates?.[0]?.content?.parts || [];

  const hasCodeExecution = allParts.some(
    (p) =>
      p.executableCode ||
      p.codeExecutionResult ||
      (p.inlineData && p.inlineData.mimeType?.startsWith('image/'))
  );

  if (hasCodeExecution) {
    // Build ordered structured parts to replace the streamed text
    const structuredParts = allParts
      .map((p) => {
        if (p.text) return { type: 'text', text: p.text };
        if (p.executableCode)
          return {
            type: 'code',
            language: p.executableCode.language || 'PYTHON',
            code: p.executableCode.code,
          };
        if (p.codeExecutionResult)
          return {
            type: 'result',
            outcome: p.codeExecutionResult.outcome,
            output: p.codeExecutionResult.output,
          };
        if (p.inlineData)
          return { type: 'image', mimeType: p.inlineData.mimeType, data: p.inlineData.data };
        return null;
      })
      .filter(Boolean);

    yield { type: 'fullResponse', parts: structuredParts };
  }

  // Grounding metadata (search sources)
  const grounding = response.candidates?.[0]?.groundingMetadata;
  if (grounding) {
    console.log('[Search grounding]', grounding);
    yield { type: 'grounding', data: grounding };
  }
};

// ── Function-calling chat (CSV tools + optional generateImage) ───────────────
// toolDeclarations: array of { name, description, parameters }
// executeFn(toolName, args) → plain JS object or Promise; may return { _imageGenerated, imageBase64, mimeType }
// options: { csvHeaders, imageParts } for building the user message and passing context

export const chatWithTools = async (
  history,
  newMessage,
  toolDeclarations,
  executeFn,
  userDisplayName = null,
  options = {}
) => {
  const { csvHeaders, imageParts } = options;
  let systemInstruction = await loadSystemPrompt();
  if (userDisplayName) {
    systemInstruction += `\n\nThe user you are talking to is ${userDisplayName}. Address them by name in your first message in this conversation.`;
  }
  const model = genAI.getGenerativeModel({
    model: MODEL,
    tools: [{ functionDeclarations: toolDeclarations }],
  });

  const baseHistory = history.map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content || '' }],
  }));

  const chatHistory = systemInstruction
    ? [
        {
          role: 'user',
          parts: [{ text: `Follow these instructions in every response:\n\n${systemInstruction}` }],
        },
        { role: 'model', parts: [{ text: "Got it! I'll follow those instructions." }] },
        ...baseHistory,
      ]
    : baseHistory;

  const chat = model.startChat({ history: chatHistory });

  let msgWithContext = csvHeaders?.length
    ? `[CSV columns: ${csvHeaders.join(', ')}]\n\n${newMessage}`
    : newMessage;

  const messageParts = [{ text: msgWithContext }];
  if (imageParts?.length) {
    for (const img of imageParts) {
      messageParts.push({
        inlineData: { mimeType: img.mimeType || 'image/png', data: img.data },
      });
    }
  }

  let response = (await chat.sendMessage(messageParts)).response;

  const charts = [];
  const toolCalls = [];
  const generatedImages = [];
  const videoCards = [];

  for (let round = 0; round < 5; round++) {
    const parts = response.candidates?.[0]?.content?.parts || [];
    const funcCall = parts.find((p) => p.functionCall);
    if (!funcCall) break;

    const { name, args } = funcCall.functionCall;
    console.log('[Tool]', name, args);
    const toolResult = await Promise.resolve(executeFn(name, args));
    console.log('[Tool result]', toolResult);

    toolCalls.push({ name, args, result: toolResult });

    if (toolResult?._chartType) {
      charts.push(toolResult);
    }
    if (toolResult?._imageGenerated && toolResult.imageBase64) {
      generatedImages.push({
        imageBase64: toolResult.imageBase64,
        mimeType: toolResult.mimeType || 'image/png',
      });
    }
    if (toolResult?._videoCard && toolResult.videoUrl) {
      videoCards.push({
        videoId: toolResult.videoId,
        title: toolResult.title,
        videoUrl: toolResult.videoUrl,
        thumbnailUrl: toolResult.thumbnailUrl,
      });
    }

    response = (
      await chat.sendMessage([
        { functionResponse: { name, response: { result: toolResult } } },
      ])
    ).response;
  }

  return { text: response.text(), charts, toolCalls, generatedImages, videoCards };
};

export const chatWithCsvTools = async (history, newMessage, csvHeaders, executeFn, userDisplayName = null) => {
  return chatWithTools(history, newMessage, CSV_TOOL_DECLARATIONS, executeFn, userDisplayName, { csvHeaders });
};
