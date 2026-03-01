import { useState } from 'react';
import './YouTubeChannelDownload.css';

const API = process.env.REACT_APP_API_URL || '';

export default function YouTubeChannelDownload({ onLogout, onNavigateToChat }) {
  const [channelUrl, setChannelUrl] = useState('https://www.youtube.com/@veritasium');
  const [maxVideos, setMaxVideos] = useState(10);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 10, message: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleDownload = async () => {
    setError('');
    setSuccess('');
    setDownloading(true);
    setProgress({ current: 0, total: maxVideos, message: 'Starting…' });

    try {
      const res = await fetch(`${API}/api/youtube/channel-data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelUrl: channelUrl.trim(),
          maxVideos: Math.min(100, Math.max(1, maxVideos)),
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || res.statusText);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let resultData = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const obj = JSON.parse(line);
            if (obj.type === 'progress') {
              setProgress({
                current: obj.current ?? 0,
                total: obj.total ?? 1,
                message: obj.message ?? '',
              });
            } else if (obj.type === 'result') {
              resultData = obj.data;
            } else if (obj.type === 'error') {
              throw new Error(obj.error || 'Download failed');
            }
          } catch (e) {
            if (e.message === 'Download failed' || (e.message && e.message.includes('error'))) throw e;
          }
        }
      }
      if (buffer.trim()) {
        try {
          const obj = JSON.parse(buffer);
          if (obj.type === 'result') resultData = obj.data;
          if (obj.type === 'error') throw new Error(obj.error || 'Download failed');
        } catch (e) {
          if (e.message !== 'Download failed' && !e.message?.includes('error')) {}
        }
      }

      if (!resultData) throw new Error('No data received');
      const blob = new Blob([JSON.stringify(resultData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `youtube-channel-data-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccess(`Downloaded ${resultData.videoCount ?? 0} videos. File saved.`);
    } catch (err) {
      setError(err.message || 'Download failed');
    } finally {
      setDownloading(false);
      setProgress({ current: 0, total: 1, message: '' });
    }
  };

  const total = Math.max(1, progress.total);
  const current = Math.min(progress.current, total);
  const percent = total ? Math.round((current / total) * 100) : 0;

  return (
    <div className="yt-download-layout">
      <aside className="yt-download-sidebar">
        <h1 className="yt-sidebar-title">YouTube Channel Download</h1>
        <nav className="yt-sidebar-nav">
          <button type="button" className="yt-nav-link yt-nav-btn" onClick={onNavigateToChat}>
            ← Back to Chat
          </button>
        </nav>
        <div className="yt-sidebar-footer">
          <button onClick={onLogout} className="yt-sidebar-logout">
            Log out
          </button>
        </div>
      </aside>
      <main className="yt-download-main">
        <header className="yt-download-header">
          <h2>Download Channel Data</h2>
          <p className="yt-download-subtitle">
            Enter a YouTube channel URL to download video metadata (title, description, transcript, duration, views, likes, comments) as JSON.
          </p>
        </header>
        <div className="yt-download-form-card">
          <label className="yt-label">Channel URL</label>
          <input
            type="url"
            className="yt-input"
            placeholder="https://www.youtube.com/@channelname"
            value={channelUrl}
            onChange={(e) => setChannelUrl(e.target.value)}
            disabled={downloading}
          />
          <label className="yt-label">Max videos (1–100)</label>
          <input
            type="number"
            className="yt-input yt-input-narrow"
            min={1}
            max={100}
            value={maxVideos}
            onChange={(e) => setMaxVideos(Number(e.target.value) || 10)}
            disabled={downloading}
          />
          <button
            type="button"
            className="yt-download-btn"
            onClick={handleDownload}
            disabled={downloading}
          >
            {downloading ? 'Downloading…' : 'Download Channel Data'}
          </button>

          {downloading && (
            <div className="yt-progress-wrap">
              <div className="yt-progress-bar">
                <div className="yt-progress-fill" style={{ width: `${percent}%` }} />
              </div>
              <div className="yt-progress-text">
                {progress.message || `${current} / ${total}`}
              </div>
            </div>
          )}

          {error && <p className="yt-message yt-error">{error}</p>}
          {success && <p className="yt-message yt-success">{success}</p>}
        </div>
      </main>
    </div>
  );
}
