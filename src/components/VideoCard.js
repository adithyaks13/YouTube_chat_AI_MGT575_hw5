import './VideoCard.css';

export default function VideoCard({ title, videoUrl, thumbnailUrl }) {
  return (
    <a
      href={videoUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="video-card"
      aria-label={`Play: ${title}`}
    >
      {thumbnailUrl && (
        <div className="video-card-thumb-wrap">
          <img src={thumbnailUrl} alt="" className="video-card-thumb" />
          <span className="video-card-play-icon" aria-hidden>▶</span>
        </div>
      )}
      <p className="video-card-title">{title}</p>
      <span className="video-card-hint">Opens in new tab</span>
    </a>
  );
}
