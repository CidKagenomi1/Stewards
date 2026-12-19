import React from 'react';

export default function SegmentedGauge({ value = 0, variant = 'green', segments = 12 }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const activeCount = Math.round((clamped / 100) * segments);
  return (
    <div className="rm-seg-bar" aria-hidden="true">
      {Array.from({ length: segments }).map((_, idx) => (
        <span
          key={idx}
          className={`rm-seg-tick ${idx < activeCount ? `is-active rm-seg-tick--${variant}` : ''}`.trim()}
        />
      ))}
    </div>
  );
}
