/**
 * One-time script: download channel data for 10 Veritasium videos and save to public/veritasium-channel-data.json.
 * Run from project root with: node scripts/download-veritasium.js
 * Requires YOUTUBE_API_KEY in .env
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { fetchChannelData } = require('../server/youtubeService');

const CHANNEL_URL = 'https://www.youtube.com/@veritasium';
const MAX_VIDEOS = 10;
const OUT_PATH = path.join(__dirname, '..', 'public', 'veritasium-channel-data.json');

async function main() {
  console.log('Downloading channel data for', CHANNEL_URL, 'max', MAX_VIDEOS, 'videos…');
  const data = await fetchChannelData(CHANNEL_URL, MAX_VIDEOS, (p) => {
    console.log(p.message || `${p.current} / ${p.total}`);
  });
  fs.writeFileSync(OUT_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log('Saved to', OUT_PATH, '| videos:', data.videoCount);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
