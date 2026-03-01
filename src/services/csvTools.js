// ── Tool declarations (sent to Gemini so it knows what functions exist) ───────

// IMPORTANT NOTE embedded in every description:
// The user message always begins with "[CSV columns: col1, col2, ...]".
// Always copy column names character-for-character from that list.
// Never guess, abbreviate, or change capitalisation.

const COL_NOTE = 'Use the exact column name as it appears in the [CSV columns: ...] header at the top of the message — copy it character-for-character, preserving spaces and capitalisation.';

export const CSV_TOOL_DECLARATIONS = [
  {
    name: 'compute_column_stats',
    description:
      'Compute descriptive statistics (mean, median, std, min, max, count) for a numeric column. ' + COL_NOTE,
    parameters: {
      type: 'OBJECT',
      properties: {
        column: {
          type: 'STRING',
          description: 'Exact column name copied from [CSV columns: ...]. Example: if the header says "Favorite Count" pass "Favorite Count", not "favorite_count".',
        },
      },
      required: ['column'],
    },
  },
  {
    name: 'get_value_counts',
    description:
      'Count occurrences of each unique value in a column (for categorical data). ' + COL_NOTE,
    parameters: {
      type: 'OBJECT',
      properties: {
        column: {
          type: 'STRING',
          description: 'Exact column name copied from [CSV columns: ...]. ' + COL_NOTE,
        },
        top_n: { type: 'NUMBER', description: 'How many top values to return (default 10)' },
      },
      required: ['column'],
    },
  },
  {
    name: 'get_top_tweets',
    description:
      'Return the top or bottom N tweets sorted by any metric, including the computed "engagement" column ' +
      '(Favorite Count / View Count). Returns tweet text + all key metrics in a readable format. ' +
      'Use this when someone asks for the best/worst/most/least performing tweets, ' +
      'e.g. "show me the 10 most engaging tweets" or "what are the least viewed tweets". ' +
      'The "engagement" column is always available once a CSV is loaded.',
    parameters: {
      type: 'OBJECT',
      properties: {
        sort_column: {
          type: 'STRING',
          description: 'Metric to sort by. Use "engagement" for engagement ratio, or any exact column name from [CSV columns: ...].',
        },
        n: { type: 'NUMBER', description: 'Number of tweets to return (default 10).' },
        ascending: {
          type: 'BOOLEAN',
          description: 'false = highest first (top performers), true = lowest first (worst performers). Default false.',
        },
      },
      required: ['sort_column'],
    },
  },
];

// ── Plot metric vs time (for channel videos JSON) ─────────────────────────────

export const PLOT_METRIC_VS_TIME_DECLARATION = {
  name: 'plot_metric_vs_time',
  description:
    'Plot a numeric metric (views, likes, comments, etc.) vs time for the channel videos the user has loaded. ' +
    'Use when the user asks to plot or visualize any numeric field over time (e.g. "plot views over time", "chart likes vs date"). ' +
    'Requires YouTube channel JSON data loaded in the conversation. Time is taken from publishedAt; metric must be an exact field name from the video objects (e.g. viewCount, likeCount, commentCount, durationSeconds).',
  parameters: {
    type: 'OBJECT',
    properties: {
      metric: {
        type: 'STRING',
        description:
          'Exact numeric field name to plot on the Y-axis. Common: viewCount, likeCount, commentCount, durationSeconds. Use the exact key from the video objects.',
      },
    },
    required: ['metric'],
  },
};

// ── Compute stats for a numeric field in channel JSON ────────────────────────

export const COMPUTE_STATS_JSON_DECLARATION = {
  name: 'compute_stats_json',
  description:
    'Compute mean, median, standard deviation, min, and max for any numeric field in the loaded YouTube channel video data. ' +
    'Use when the user asks for statistics, average, or distribution of a numeric column (e.g. "what\'s the average view count?", "stats for likes", "distribution of comments", "median duration"). ' +
    'Requires YouTube channel JSON loaded in the conversation. Use the exact field name from the video objects: viewCount, likeCount, commentCount, durationSeconds.',
  parameters: {
    type: 'OBJECT',
    properties: {
      column: {
        type: 'STRING',
        description:
          'Exact numeric field name from the video objects. Common: viewCount, likeCount, commentCount, durationSeconds. Use the exact key.',
      },
    },
    required: ['column'],
  },
};

// ── Play video (clickable card opens YouTube in new tab) ──────────────────────

export const PLAY_VIDEO_DECLARATION = {
  name: 'play_video',
  description:
    'When the user asks to "play" or "open" a video from the loaded YouTube channel data, use this tool to show a clickable card that opens the video on YouTube. ' +
    'Requires YouTube channel JSON loaded in the conversation. The user can specify which video by: (1) ordinal position — e.g. "first video" = ordinal 1, "third" = 3; (2) partial title — e.g. "the asbestos video" use title_contains "asbestos"; (3) most viewed — use most_viewed true to pick the video with highest view count.',
  parameters: {
    type: 'OBJECT',
    properties: {
      ordinal: {
        type: 'NUMBER',
        description: '1-based position in the channel video list (1 = first, 2 = second). Use when the user says "first video", "second", "play #3", etc.',
      },
      title_contains: {
        type: 'STRING',
        description: 'Substring to match in the video title (case-insensitive). Use when the user refers to a video by topic, e.g. "asbestos video", "play the jet engines one".',
      },
      most_viewed: {
        type: 'BOOLEAN',
        description: 'If true, select the video with the highest view count. Use when the user says "most viewed", "play the most popular", etc.',
      },
    },
  },
};

// ── Image generation tool (used when user attaches an anchor image) ───────────

export const GENERATE_IMAGE_DECLARATION = {
  name: 'generateImage',
  description:
    'Generate a new image from a text prompt and the reference (anchor) image the user attached. ' +
    'Use this when the user wants to create a new image based on their uploaded image (e.g. "make it watercolor", "turn this into a logo", "generate a variation"). ' +
    'The prompt should describe the desired transformation or style; the model will use the attached image as the anchor/reference.',
  parameters: {
    type: 'OBJECT',
    properties: {
      prompt: {
        type: 'STRING',
        description: 'Clear description of the image to generate, including style or transformation (e.g. "Watercolor painting style", "As a minimalist logo").',
      },
    },
    required: ['prompt'],
  },
};

// ── Parse a CSV line, respecting quoted fields ────────────────────────────────

const parseLine = (line) => {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
};

// ── Parse a full CSV text into an array of row objects ────────────────────────

export const parseCsvToRows = (text) => {
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = parseLine(lines[0]).map((h) => h.replace(/^"|"$/g, ''));
  const rows = lines.slice(1).map((line) => {
    const vals = parseLine(line);
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = (vals[i] || '').replace(/^"|"$/g, '');
    });
    return obj;
  });
  return { headers, rows };
};

// ── Column lookup (case-insensitive + whitespace-tolerant) ───────────────────
// Gemini often passes column names in a slightly different case than the CSV header.
// This finds the actual header key so the lookup always works.

const resolveCol = (rows, name) => {
  if (!rows.length || !name) return name;
  const keys = Object.keys(rows[0]);
  // 1. exact match
  if (keys.includes(name)) return name;
  const norm = (s) => s.toLowerCase().replace(/[\s_-]+/g, '');
  const target = norm(name);
  // 2. normalised match
  return keys.find((k) => norm(k) === target) || name;
};

// ── Math helpers ──────────────────────────────────────────────────────────────

const numericValues = (rows, col) =>
  rows.map((r) => parseFloat(r[col])).filter((v) => !isNaN(v));

const median = (sorted) =>
  sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];

const fmt = (n) => +n.toFixed(4);

// ── Build a slim CSV with only the key analytical columns ────────────────────
// Extracts text, language, type, engagement metrics, and the computed engagement
// ratio. Returns a plain CSV string Gemini can read directly in its context —
// no base64 or Python needed. ~6-10k tokens for a 250-row tweet dataset.

const SLIM_PATTERNS = [
  /^text$/i,
  /^language$/i,
  /^type$/i,
  /^view.?count$/i,
  /^reply.?count$/i,
  /^retweet.?count$/i,
  /^quote.?count$/i,
  /^favorite.?count$/i,
  /^(created.?at|timestamp|date)$/i,
  /^engagement$/i,            // computed column added by enrichWithEngagement
];

export const buildSlimCsv = (rows, headers) => {
  if (!rows.length || !headers.length) return '';

  // Pick columns that match any slim pattern, preserving header order
  const slimHeaders = headers.filter((h) => SLIM_PATTERNS.some((re) => re.test(h)));
  if (!slimHeaders.length) return '';

  const escapeCell = (v) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };

  const lines = [
    slimHeaders.join(','),
    ...rows.map((r) => slimHeaders.map((h) => escapeCell(r[h])).join(',')),
  ];
  return lines.join('\n');
};

// ── Enrich rows with computed engagement column ───────────────────────────────
// Adds engagement = Favorite Count / View Count to every row.
// Returns { rows: enrichedRows, headers: updatedHeaders }.
// Safe to call even if the columns aren't present (skips gracefully).

export const enrichWithEngagement = (rows, headers) => {
  if (!rows.length) return { rows, headers };

  // Auto-detect favorite and view columns
  const favCol =
    headers.find((h) => /favorite.?count/i.test(h)) ||
    headers.find((h) => /^likes?$/i.test(h));
  const viewCol =
    headers.find((h) => /view.?count/i.test(h)) ||
    headers.find((h) => /^views?$/i.test(h));

  if (!favCol || !viewCol) return { rows, headers };
  if (headers.includes('engagement')) return { rows, headers }; // already added

  const enriched = rows.map((r) => {
    const fav  = parseFloat(r[favCol]);
    const view = parseFloat(r[viewCol]);
    const eng  = !isNaN(fav) && !isNaN(view) && view > 0
      ? +(fav / view).toFixed(6)
      : null;
    return { ...r, engagement: eng };
  });

  return { rows: enriched, headers: [...headers, 'engagement'] };
};

// ── Dataset summary (auto-computed when CSV is loaded) ───────────────────────
// Returns a compact markdown string describing every column so Gemini always
// has exact column names, types, and value distributions in its context.

export const computeDatasetSummary = (rows, headers) => {
  if (!rows.length || !headers.length) return '';

  const lines = [`**Dataset: ${rows.length} rows × ${headers.length} columns**\n`];
  const numericCols = [];
  const categoricalCols = [];

  headers.forEach((h) => {
    const vals = rows.map((r) => r[h]).filter((v) => v !== '' && v !== undefined && v !== null);
    const numVals = vals.map((v) => parseFloat(v)).filter((v) => !isNaN(v));
    const numericRatio = numVals.length / (vals.length || 1);

    if (numericRatio >= 0.8 && numVals.length > 0) {
      const mean = numVals.reduce((a, b) => a + b, 0) / numVals.length;
      numericCols.push({
        name: h,
        count: numVals.length,
        mean: +mean.toFixed(2),
        min: Math.min(...numVals),
        max: Math.max(...numVals),
      });
    } else {
      const counts = {};
      vals.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
      const top = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([v, n]) => `${v} (${n})`)
        .join(', ');
      categoricalCols.push({ name: h, unique: Object.keys(counts).length, top });
    }
  });

  if (numericCols.length) {
    lines.push('**Numeric columns** (exact names — use these verbatim in tool calls):');
    numericCols.forEach((c) => {
      lines.push(`  • "${c.name}": mean=${c.mean}, min=${c.min}, max=${c.max}, n=${c.count}`);
    });
  }

  if (categoricalCols.length) {
    lines.push('\n**Categorical columns** (exact names — use these verbatim in tool calls):');
    categoricalCols.forEach((c) => {
      lines.push(`  • "${c.name}": ${c.unique} unique values — top: ${c.top}`);
    });
  }

  return lines.join('\n');
};

// ── Client-side tool executor ─────────────────────────────────────────────────
// sessionJsonString: optional JSON string (YouTube channel data) for plot_metric_vs_time

function getVideosFromSessionJson(sessionJsonString) {
  if (!sessionJsonString || typeof sessionJsonString !== 'string') return null;
  try {
    const parsed = JSON.parse(sessionJsonString);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.videos)) return parsed.videos;
    return null;
  } catch {
    return null;
  }
}

function formatTimeLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export const executeTool = (toolName, args, rows, sessionJsonString = null) => {
  const availableHeaders = rows?.length ? Object.keys(rows[0]) : [];
  const videos = getVideosFromSessionJson(sessionJsonString);
  console.group(`[Tool] ${toolName}`);
  console.log('args:', args);
  console.log('rows:', rows?.length ?? 0, 'videos:', videos?.length ?? 0);
  console.groupEnd();

  switch (toolName) {
    case 'plot_metric_vs_time': {
      if (!videos?.length) {
        return { error: 'No channel video data loaded. Please load YouTube channel JSON first (e.g. from the YouTube Channel Download tab).' };
      }
      const metric = args.metric && String(args.metric).trim();
      if (!metric) return { error: 'metric is required (e.g. viewCount, likeCount, commentCount)' };
      const first = videos[0];
      if (first[metric] === undefined) {
        const keys = Object.keys(first).filter((k) => typeof first[k] === 'number' || (typeof first[k] === 'string' && /^\d+$/.test(first[k])));
        return { error: `Unknown metric "${metric}". Available numeric/time fields: ${keys.join(', ')}` };
      }
      const chartData = videos
        .map((v) => ({
          time: formatTimeLabel(v.publishedAt),
          timeSort: new Date(v.publishedAt || 0).getTime(),
          [metric]: typeof v[metric] === 'number' ? v[metric] : parseInt(v[metric], 10) || 0,
        }))
        .sort((a, b) => a.timeSort - b.timeSort);
      return {
        _chartType: 'metric_vs_time',
        data: chartData,
        metricColumn: metric,
        timeColumn: 'publishedAt',
      };
    }

    case 'compute_stats_json': {
      if (!videos?.length) {
        return { error: 'No channel video data loaded. Please load YouTube channel JSON first (e.g. from the YouTube Channel Download tab).' };
      }
      const col = args.column && String(args.column).trim();
      if (!col) return { error: 'column is required (e.g. viewCount, likeCount, commentCount, durationSeconds)' };
      const first = videos[0];
      if (first[col] === undefined) {
        const keys = Object.keys(first).filter((k) => typeof first[k] === 'number' || (typeof first[k] === 'string' && /^\d+$/.test(first[k])));
        return { error: `Unknown column "${col}". Available numeric fields: ${keys.join(', ')}` };
      }
      const vals = videos
        .map((v) => (typeof v[col] === 'number' ? v[col] : parseInt(v[col], 10)))
        .filter((n) => !isNaN(n));
      if (!vals.length) {
        return { error: `No numeric values found for "${col}".` };
      }
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sorted = [...vals].sort((a, b) => a - b);
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      return {
        column: col,
        count: vals.length,
        mean: fmt(mean),
        median: fmt(median(sorted)),
        std: fmt(Math.sqrt(variance)),
        min: Math.min(...vals),
        max: Math.max(...vals),
      };
    }

    case 'play_video': {
      if (!videos?.length) {
        return { error: 'No channel video data loaded. Please load YouTube channel JSON first (e.g. from the YouTube Channel Download tab).' };
      }
      const { ordinal, title_contains, most_viewed } = args || {};
      let chosen = null;
      if (most_viewed === true) {
        chosen = [...videos].sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0))[0];
      } else if (title_contains && String(title_contains).trim()) {
        const q = String(title_contains).trim().toLowerCase();
        chosen = videos.find((v) => (v.title || '').toLowerCase().includes(q));
        if (!chosen) {
          return { error: `No video title contains "${title_contains}". Try a different phrase or use ordinal (e.g. first, second).` };
        }
      } else if (ordinal != null && Number(ordinal) >= 1) {
        const idx = Math.floor(Number(ordinal)) - 1;
        chosen = videos[idx] || null;
        if (!chosen) {
          return { error: `There are ${videos.length} videos; ordinal ${ordinal} is out of range. Use 1 to ${videos.length}.` };
        }
      } else {
        return { error: 'Specify which video: use ordinal (e.g. 1 for first), title_contains (e.g. "asbestos"), or most_viewed: true.' };
      }
      const videoId = chosen.videoId || chosen.video_id;
      const title = chosen.title || 'Video';
      const videoUrl = chosen.videoUrl || `https://www.youtube.com/watch?v=${videoId}`;
      const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null;
      return {
        _videoCard: true,
        videoId,
        title,
        videoUrl,
        thumbnailUrl,
      };
    }

    case 'compute_column_stats': {
      const col = resolveCol(rows, args.column);
      console.log(`[compute_column_stats] resolved column: "${args.column}" → "${col}"`);
      const vals = numericValues(rows, col);
      if (!vals.length)
        return { error: `No numeric values found in column "${col}". Available columns: ${availableHeaders.join(', ')}` };
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sorted = [...vals].sort((a, b) => a - b);
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      return {
        column: col,
        count: vals.length,
        mean: fmt(mean),
        median: fmt(median(sorted)),
        std: fmt(Math.sqrt(variance)),
        min: Math.min(...vals),
        max: Math.max(...vals),
      };
    }

    case 'get_value_counts': {
      const col = resolveCol(rows, args.column);
      console.log(`[get_value_counts] resolved column: "${args.column}" → "${col}"`);
      const topN = args.top_n || 10;
      const counts = {};
      rows.forEach((r) => {
        const v = r[col];
        if (v !== undefined && v !== '') counts[v] = (counts[v] || 0) + 1;
      });
      const sorted = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, topN);
      return {
        column: col,
        total_rows: rows.length,
        value_counts: Object.fromEntries(sorted),
      };
    }

    case 'get_top_tweets': {
      const sortCol = resolveCol(rows, args.sort_column) || args.sort_column;
      console.log(`[get_top_tweets] sort="${sortCol}" n=${args.n} asc=${args.ascending}`);
      const n   = args.n || 10;
      const asc = args.ascending ?? false;

      // Detect text column for display
      const textCol =
        availableHeaders.find((h) => /^text$/i.test(h)) ||
        availableHeaders.find((h) => /text|content|tweet|body/i.test(h));

      // Detect key metric columns
      const favCol  = availableHeaders.find((h) => /favorite.?count/i.test(h));
      const viewCol = availableHeaders.find((h) => /view.?count/i.test(h));
      const engCol  = availableHeaders.includes('engagement') ? 'engagement' : null;

      const sorted = [...rows].sort((a, b) => {
        const av = parseFloat(a[sortCol]);
        const bv = parseFloat(b[sortCol]);
        if (!isNaN(av) && !isNaN(bv)) return asc ? av - bv : bv - av;
        return 0;
      });

      const topRows = sorted.slice(0, n).map((r, i) => {
        const out = { rank: i + 1 };
        if (textCol) out.text = String(r[textCol] || '').slice(0, 150);
        if (favCol)  out[favCol]  = r[favCol];
        if (viewCol) out[viewCol] = r[viewCol];
        if (engCol)  out.engagement = r.engagement;
        return out;
      });

      if (!topRows.length)
        return { error: `No rows found. Column "${sortCol}" may not exist. Available: ${availableHeaders.join(', ')}` };

      return {
        sort_column: sortCol,
        direction: asc ? 'ascending (lowest first)' : 'descending (highest first)',
        count: topRows.length,
        tweets: topRows,
      };
    }

    default:
      return { error: `Unknown tool: ${toolName}` };
  }
};
