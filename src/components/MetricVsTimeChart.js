import { useState, useRef } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import html2canvas from 'html2canvas';
import './MetricVsTimeChart.css';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const value = p?.value;
  const name = p?.name || p?.dataKey;
  return (
    <div className="metric-time-tooltip">
      <p className="metric-time-tooltip-label">{label}</p>
      <p className="metric-time-tooltip-value">
        {name}: <strong>{typeof value === 'number' ? value.toLocaleString() : value}</strong>
      </p>
    </div>
  );
}

export default function MetricVsTimeChart({ data, metricColumn = 'viewCount', timeColumn = 'time' }) {
  const [enlarged, setEnlarged] = useState(false);
  const chartRef = useRef(null);

  if (!data?.length) return null;

  const dataKey = metricColumn;
  const displayName = metricColumn.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());

  const chartContent = (
    <div className="metric-time-chart">
      <p className="metric-time-chart-title">{displayName} vs time</p>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart
          data={data}
          margin={{ top: 8, right: 16, left: 0, bottom: 24 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
          <XAxis
            dataKey="time"
            tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }}
            axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
            tickLine={false}
            angle={-35}
            textAnchor="end"
            interval={0}
          />
          <YAxis
            tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={55}
            tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : v)}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Line
            type="monotone"
            dataKey={dataKey}
            name={displayName}
            stroke="#818cf8"
            strokeWidth={2}
            dot={{ fill: '#818cf8', r: 3 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  const handleDownload = async () => {
    const el = chartRef.current;
    if (!el) return;
    try {
      const canvas = await html2canvas(el, {
        backgroundColor: 'rgba(13, 17, 23, 0.95)',
        scale: 2,
      });
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `metric-vs-time-${metricColumn}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download failed', err);
    }
  };

  return (
    <>
      <div
        className="metric-time-chart-wrap"
        onClick={() => setEnlarged(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setEnlarged(true)}
        aria-label="Click to enlarge"
      >
        {chartContent}
      </div>

      {enlarged && (
        <div
          className="metric-time-lightbox"
          onClick={() => setEnlarged(false)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Escape' && setEnlarged(false)}
          aria-label="Close"
        >
          <div className="metric-time-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <div className="metric-time-chart metric-time-chart-large" ref={chartRef}>
              <p className="metric-time-chart-title">{displayName} vs time</p>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart
                  data={data}
                  margin={{ top: 8, right: 24, left: 8, bottom: 32 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 12 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                    tickLine={false}
                    angle={-35}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis
                    tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                    tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : v)}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                  <Line
                    type="monotone"
                    dataKey={dataKey}
                    name={displayName}
                    stroke="#818cf8"
                    strokeWidth={2}
                    dot={{ fill: '#818cf8', r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="metric-time-lightbox-actions">
              <button type="button" className="metric-time-download-btn" onClick={handleDownload}>
                Download
              </button>
              <button type="button" className="metric-time-close-btn" onClick={() => setEnlarged(false)}>
                × Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
