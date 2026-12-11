import React from 'react';

export default function ProgressBar({ value = 0, label, detail }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="progress-wrap">
      {(label || detail !== undefined) && (
        <div className="progress-header">
          <span>{label}</span>
          <span>{detail !== undefined ? detail : `${clamped}%`}</span>
        </div>
      )}
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}
