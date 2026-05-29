import React from 'react';

interface ReplayControlsProps {
  isPlaying: boolean;
  speed: number;
  timeframe: string;
  onPlay: () => void;
  onPause: () => void;
  onBack: () => void;
  onForward: () => void;
  onSpeedChange: (speed: number) => void;
  onTFChange: (tf: string) => void;
  isAutoScrollOn: boolean;
  onAutoScrollToggle: () => void;
}

export function ReplayControls({
  isPlaying,
  speed,
  timeframe,
  onPlay,
  onPause,
  onBack,
  onForward,
  onSpeedChange,
  onTFChange,
  isAutoScrollOn,
  onAutoScrollToggle,
}: ReplayControlsProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        background: 'rgba(0,0,0,0.4)',
        borderRadius: 10,
        padding: '6px 10px',
        border: '1px solid #1f2937',
      }}
    >
      {/* Speed indicator */}
      <span style={{ color: '#6b7280', fontSize: 11, minWidth: 40, textAlign: 'center' }}>
        {speed}x per sec
      </span>

      {/* Speed slider */}
      <div style={{ position: 'relative', width: 100 }}>
        <input
          type="range"
          min={1}
          max={100}
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          style={{ width: '100%', accentColor: '#3b82f6', height: 4 }}
        />
      </div>

      {/* Back one bar */}
      <button onClick={onBack} style={ctrlBtn}>
        ⏮
      </button>

      {/* Play/Pause */}
      <button
        onClick={isPlaying ? onPause : onPlay}
        style={{
          ...ctrlBtn,
          width: 36,
          height: 36,
          borderRadius: '50%',
          background: isPlaying ? '#1f2937' : '#fff',
          color: isPlaying ? '#fff' : '#000',
          fontSize: 14,
        }}
      >
        {isPlaying ? '⏸' : '▶'}
      </button>

      {/* Timeframe dropdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <select
          value={timeframe}
          onChange={(e) => onTFChange(e.target.value)}
          style={{
            background: '#1f2937',
            border: 'none',
            color: '#fff',
            borderRadius: 6,
            padding: '4px 6px',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          {['1m', '5m', '15m', '30m', '1h', '4h', '1d'].map((tf) => (
            <option key={tf} value={tf}>
              {tf}
            </option>
          ))}
        </select>
      </div>

      {/* Forward one bar */}
      <button onClick={onForward} style={ctrlBtn}>
        ⏭
      </button>

      {/* Auto-scroll toggle */}
      <button
        onClick={onAutoScrollToggle}
        style={{
          width: 44,
          height: 22,
          borderRadius: 11,
          border: 'none',
          cursor: 'pointer',
          background: isAutoScrollOn ? '#3b82f6' : '#333',
          position: 'relative',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: isAutoScrollOn ? 22 : 2,
            width: 18,
            height: 18,
            borderRadius: '50%',
            background: '#fff',
            transition: 'left 0.2s',
          }}
        />
      </button>
    </div>
  );
}

const ctrlBtn: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 6,
  border: 'none',
  cursor: 'pointer',
  background: 'transparent',
  color: '#9ca3af',
  fontSize: 14,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
