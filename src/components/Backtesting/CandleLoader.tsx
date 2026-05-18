import React from 'react';

export interface CandleLoaderProps {
  progress:  number;   // 0-100
  loaded:    string;   // "8.2 MB"
  stage:     'downloading' | 'parsing' | 'building' | 'done';
}

export function CandleLoader({ progress, loaded, stage }: CandleLoaderProps) {
  const stages = {
    downloading: `Downloading XAUUSD data... ${loaded}`,
    parsing:     'Parsing 3.5M candles...',
    building:    'Building chart...',
    done:        'Ready!',
  };

  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 9999,
      background: '#0a0a0f',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', gap: 20,
    }}>
      {/* Animated candlestick icon */}
      <div style={{ fontSize: 40 }} className="animate-bounce">📊</div>

      <div style={{ textAlign: 'center' }}>
        <div style={{ color: '#fff', fontWeight: 700, fontSize: 16, marginBottom: 8 }}>
          Loading Historical Data
        </div>
        <div style={{ color: '#9ca3af', fontSize: 13 }}>
          {stages[stage]}
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ width: 280, height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width:  `${progress}%`,
          background: 'linear-gradient(90deg, #26a69a, #4db6ac)',
          borderRadius: 4,
          transition: 'width 0.3s ease',
        }}/>
      </div>

      <div style={{ color: '#6b7280', fontSize: 11 }}>
        {progress}% · {loaded} of ~18 MB
      </div>
    </div>
  );
}
