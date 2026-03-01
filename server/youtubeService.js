/**
 * Fetches YouTube channel video metadata (and optionally transcripts) using YouTube Data API v3.
 * Requires YOUTUBE_API_KEY in env.
 */

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';

function getApiKey() {
  const key = process.env.YOUTUBE_API_KEY || process.env.REACT_APP_YOUTUBE_API_KEY;
  if (!key) throw new Error('YOUTUBE_API_KEY is not set');
  return key;
}

/**
 * Parse channel URL to get either channel ID (UC...) or handle (@xxx or xxx).
 */
function parseChannelUrl(url) {
  const s = (url || '').trim();
  if (!s) throw new Error('Channel URL is required');
  try {
    const u = new URL(s);
    if (!/youtube\.com|youtu\.be/i.test(u.hostname)) throw new Error('Invalid YouTube URL');
    const path = u.pathname.replace(/\/$/, '');
    // /channel/UCxxxxxxxxxxxxxxxxxxxxxxxxxx
    const channelMatch = path.match(/\/channel\/(UC[\w-]{22})/i);
    if (channelMatch) return { channelId: channelMatch[1] };
    // /@handle or /c/customName
    const handleMatch = path.match(/\/(@[\w.-]+)/i) || path.match(/\/(c\/[\w.-]+)/i);
    if (handleMatch) return { handle: handleMatch[1].replace(/^c\//i, '@') };
    if (path.startsWith('/c/')) return { handle: '@' + path.slice(3) };
    throw new Error('Could not parse channel URL. Use a URL like https://www.youtube.com/@channelname or https://www.youtube.com/channel/UC...');
  } catch (e) {
    if (e.message.startsWith('Could not') || e.message.startsWith('Invalid')) throw e;
    throw new Error('Invalid channel URL');
  }
}

const YOUTUBE_API_ENABLE_URL = 'https://console.cloud.google.com/apis/library/youtube.googleapis.com';

async function fetchJson(url) {
  const res = await fetch(url);
  const data = await res.json();
  if (data.error) {
    const msg = data.error.message || data.error.errors?.[0]?.message || JSON.stringify(data.error);
    if (/has not been used|is disabled|Enable it by visiting/i.test(msg)) {
      throw new Error(
        `YouTube Data API v3 is not enabled for your project. Enable it here: ${YOUTUBE_API_ENABLE_URL} — then wait a minute and try again.`
      );
    }
    throw new Error(`YouTube API: ${msg}`);
  }
  return data;
}

/**
 * Resolve handle or channel ID to channel ID.
 */
async function resolveChannelId(identifier, key) {
  const { channelId, handle } = identifier;
  if (channelId) return channelId;
  const handleParam = handle.startsWith('@') ? handle : `@${handle}`;
  const url = `${YOUTUBE_API_BASE}/channels?part=snippet&forHandle=${encodeURIComponent(handleParam)}&key=${key}`;
  const data = await fetchJson(url);
  if (!data.items?.length) throw new Error(`Channel not found: ${handleParam}`);
  return data.items[0].id;
}

/**
 * Get uploads playlist ID for a channel.
 */
async function getUploadsPlaylistId(channelId, key) {
  const url = `${YOUTUBE_API_BASE}/channels?part=contentDetails&id=${channelId}&key=${key}`;
  const data = await fetchJson(url);
  const uploadsId = data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsId) throw new Error('Could not get uploads playlist for channel');
  return uploadsId;
}

/**
 * Get video IDs from uploads playlist (up to maxResults).
 */
async function getVideoIdsFromPlaylist(playlistId, maxResults, key) {
  const ids = [];
  let nextPageToken = null;
  do {
    const url = `${YOUTUBE_API_BASE}/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=${Math.min(50, maxResults - ids.length)}&key=${key}${nextPageToken ? `&pageToken=${nextPageToken}` : ''}`;
    const data = await fetchJson(url);
    const items = data.items || [];
    for (const item of items) {
      const vid = item.snippet?.resourceId?.videoId;
      if (vid) ids.push(vid);
    }
    nextPageToken = data.nextPageToken || null;
    if (ids.length >= maxResults || !nextPageToken) break;
  } while (true);
  return ids.slice(0, maxResults);
}

/**
 * Get video details (snippet, contentDetails, statistics) for up to 50 IDs per request.
 */
async function getVideoDetails(videoIds, key) {
  const results = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50);
    const url = `${YOUTUBE_API_BASE}/videos?part=snippet,contentDetails,statistics&id=${chunk.join(',')}&key=${key}`;
    const data = await fetchJson(url);
    results.push(...(data.items || []));
  }
  return results;
}

/**
 * Fetch transcript for a video (if available). Returns null if not available.
 */
async function fetchTranscript(videoId) {
  try {
    const { YoutubeTranscript } = await import('youtube-transcript');
    const chunks = await YoutubeTranscript.fetchTranscript(videoId);
    if (Array.isArray(chunks) && chunks.length) {
      return chunks.map((c) => ({ text: c.text, offset: c.offset, duration: c.duration })).filter(Boolean);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Format ISO 8601 duration (e.g. PT15M33S) to seconds or readable string.
 */
function parseDuration(iso) {
  if (!iso) return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return iso;
  const h = parseInt(match[1] || 0, 10);
  const m = parseInt(match[2] || 0, 10);
  const s = parseInt(match[3] || 0, 10);
  return { seconds: h * 3600 + m * 60 + s, formatted: `${h ? h + 'h ' : ''}${m}m ${s}s`.trim() };
}

/**
 * Main: fetch channel data for up to maxVideos. Calls onProgress({ current, total, message }).
 */
async function fetchChannelData(channelUrl, maxVideos, onProgress = () => {}) {
  const key = getApiKey();
  const capped = Math.min(100, Math.max(1, parseInt(maxVideos, 10) || 10));

  onProgress({ current: 0, total: capped, message: 'Resolving channel…' });
  const identifier = parseChannelUrl(channelUrl);
  const channelId = await resolveChannelId(identifier, key);

  onProgress({ current: 0, total: capped, message: 'Fetching uploads list…' });
  const uploadsId = await getUploadsPlaylistId(channelId, key);
  const videoIds = await getVideoIdsFromPlaylist(uploadsId, capped, key);

  if (!videoIds.length) {
    return { channelUrl, channelId, videoCount: 0, videos: [] };
  }

  onProgress({ current: 0, total: videoIds.length, message: 'Fetching video metadata…' });
  const details = await getVideoDetails(videoIds, key);

  const videos = [];
  for (let i = 0; i < details.length; i++) {
    const v = details[i];
    const vid = v.id;
    const snippet = v.snippet || {};
    const stat = v.statistics || {};
    const content = v.contentDetails || {};
    const duration = parseDuration(content.duration);

    onProgress({ current: i + 1, total: details.length, message: `Fetching transcript ${i + 1}/${details.length}…` });
    const transcript = await fetchTranscript(vid);

    videos.push({
      videoId: vid,
      videoUrl: `https://www.youtube.com/watch?v=${vid}`,
      title: snippet.title || null,
      description: snippet.description || null,
      publishedAt: snippet.publishedAt || null,
      durationSeconds: duration?.seconds ?? null,
      durationFormatted: duration?.formatted ?? null,
      viewCount: stat.viewCount != null ? parseInt(stat.viewCount, 10) : null,
      likeCount: stat.likeCount != null ? parseInt(stat.likeCount, 10) : null,
      commentCount: stat.commentCount != null ? parseInt(stat.commentCount, 10) : null,
      transcript: transcript,
    });
  }

  return {
    channelUrl,
    channelId,
    videoCount: videos.length,
    videos,
  };
}

module.exports = { fetchChannelData, parseChannelUrl };
