import React, { useState } from 'react';
import { IChartApi } from 'lightweight-charts';

interface Drawing {
  id: string;
  type: string;
  color?: string;
  fontSize?: number;
  locked?: boolean;
  borderColor?: string;
  showMiddleLine?: boolean;
  showBackground?: boolean;
  screenY?: number;
}

interface DrawingEditToolbarProps {
  drawing: Drawing;
  chart: IChartApi | null;
  onChange: (drawing: Drawing) => void;
  onDelete: () => void;
}

export function DrawingEditToolbar({
  drawing,
  chart,
  onChange,
  onDelete,
}: DrawingEditToolbarProps) {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showStyleModal, setShowStyleModal] = useState(false);

  const toolbarY = drawing.screenY ? Math.max(48, drawing.screenY - 44) : 160;

  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: toolbarY,
          left: 180,
          zIndex: 20,
          background: '#1a1a1a',
          border: '1px solid #2a2a2a',
          borderRadius: 8,
          padding: '5px 8px',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
          pointerEvents: 'auto',
        }}
      >
        {/* Move */}
        <ToolBtn icon="⊹" tip="Move" onClick={() => {}} />
        {/* Type selector */}
        <ToolBtn icon="▭" tip="Change type" onClick={() => {}} />
        {/* Text */}
        <ToolBtn icon="T" tip="Text" onClick={() => {}} />

        <div style={{ width: 1, height: 20, background: '#2a2a2a', margin: '0 3px' }} />

        {/* Color */}
        <button
          onClick={() => setShowColorPicker((p) => !p)}
          title="Color"
          style={{
            width: 26,
            height: 26,
            borderRadius: 4,
            border: '2px solid #4b5563',
            background: drawing.color || '#fff',
            cursor: 'pointer',
          }}
        />

        {/* Line style */}
        <ToolBtn icon="─" tip="Line style" onClick={() => {}} />

        {/* Font size (for text drawings) */}
        {drawing.type === 'text' && (
          <input
            type="number"
            value={drawing.fontSize || 14}
            onChange={(e) =>
              onChange({ ...drawing, fontSize: Number(e.target.value) })
            }
            style={{
              width: 36,
              background: '#1f2937',
              border: '1px solid #374151',
              borderRadius: 4,
              color: '#fff',
              padding: '2px 4px',
              fontSize: 12,
              textAlign: 'center',
            }}
          />
        )}

        {/* Circle */}
        <ToolBtn icon="○" tip="Circle" onClick={() => {}} />

        <div style={{ width: 1, height: 20, background: '#2a2a2a', margin: '0 3px' }} />

        {/* Lock */}
        <ToolBtn
          icon="🔒"
          tip="Lock"
          onClick={() =>
            onChange({ ...drawing, locked: !drawing.locked })
          }
        />
        {/* Anchor */}
        <ToolBtn icon="⚓" tip="Anchor type" onClick={() => {}} />
        {/* Delete */}
        <ToolBtn
          icon="🗑"
          tip="Delete"
          onClick={onDelete}
          style={{ color: '#ef5350' }}
        />
        {/* More */}
        <ToolBtn
          icon="···"
          tip="More options"
          onClick={() => setShowStyleModal(true)}
        />
      </div>

      {/* Style edit modal */}
      {showStyleModal && (
        <DrawingStyleModal
          drawing={drawing}
          onChange={onChange}
          onClose={() => setShowStyleModal(false)}
        />
      )}
    </>
  );
}

function DrawingStyleModal({
  drawing,
  onChange,
  onClose,
}: {
  drawing: Drawing;
  onChange: (drawing: Drawing) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState('Style');
  const TABS = ['Style', 'Text', 'Coordinates', 'Visibility'];

  return (
    <div
      style={{
        position: 'absolute',
        top: '20%',
        left: '30%',
        zIndex: 30,
        background: '#1a1a1a',
        border: '1px solid #2a2a2a',
        borderRadius: 10,
        padding: '0',
        width: 300,
        boxShadow: '0 20px 60px rgba(0,0,0,0.7)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '14px 16px',
          borderBottom: '1px solid #2a2a2a',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>
            {drawing.type.charAt(0).toUpperCase() + drawing.type.slice(1)}
          </span>
          <button
            style={{
              background: 'none',
              border: 'none',
              color: '#6b7280',
              cursor: 'pointer',
            }}
          >
            ✏
          </button>
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: '#6b7280',
            cursor: 'pointer',
            fontSize: 18,
          }}
        >
          ✕
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid #2a2a2a' }}>
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              flex: 1,
              padding: '10px 4px',
              border: 'none',
              background: 'transparent',
              borderBottom: tab === t ? '2px solid #3b82f6' : '2px solid transparent',
              color: tab === t ? '#fff' : '#6b7280',
              cursor: 'pointer',
              fontSize: 12,
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Style tab content */}
      {tab === 'Style' && (
        <div style={{ padding: 16 }}>
          {/* Extend */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <span style={{ color: '#9ca3af', fontSize: 13 }}>Extend</span>
            <select
              style={{
                background: '#111',
                border: '1px solid #2a2a2a',
                borderRadius: 6,
                color: '#fff',
                padding: '5px 8px',
                fontSize: 12,
              }}
            >
              <option>Extend right</option>
              <option>Extend left</option>
              <option>Both</option>
              <option>None</option>
            </select>
          </div>

          {/* Border color */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <span style={{ color: '#9ca3af', fontSize: 13 }}>Border</span>
            <div
              style={{
                width: 32,
                height: 28,
                borderRadius: 4,
                border: '1px solid #374151',
                background: drawing.borderColor || '#000',
                cursor: 'pointer',
              }}
            />
          </div>

          {/* Middle line */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <input
              type="checkbox"
              checked={drawing.showMiddleLine || false}
              onChange={(e) =>
                onChange({
                  ...drawing,
                  showMiddleLine: e.target.checked,
                })
              }
            />
            <span style={{ color: '#9ca3af', fontSize: 13 }}>Middle line</span>
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: 4,
                border: '1px solid #374151',
                background: '#6b2fa0',
                marginLeft: 'auto',
              }}
            />
          </div>

          {/* Background */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <input
              type="checkbox"
              checked={drawing.showBackground !== false}
              onChange={(e) =>
                onChange({
                  ...drawing,
                  showBackground: e.target.checked,
                })
              }
            />
            <span style={{ color: '#9ca3af', fontSize: 13 }}>Background</span>
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: 4,
                border: '1px solid #374151',
                background: '#6b2020',
                marginLeft: 'auto',
              }}
            />
          </div>

          {/* Template */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <select
              style={{
                background: '#111',
                border: '1px solid #2a2a2a',
                borderRadius: 6,
                color: '#fff',
                padding: '7px 10px',
                fontSize: 12,
              }}
            >
              <option>Template</option>
            </select>
          </div>
        </div>
      )}

      {/* Buttons */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 8,
          padding: '12px 16px',
          borderTop: '1px solid #2a2a2a',
        }}
      >
        <button
          onClick={onClose}
          style={{
            padding: '8px 16px',
            background: 'transparent',
            border: '1px solid #374151',
            borderRadius: 6,
            color: '#9ca3af',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          onClick={onClose}
          style={{
            padding: '8px 16px',
            background: '#3b82f6',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Ok
        </button>
      </div>
    </div>
  );
}

function ToolBtn({
  icon,
  tip,
  onClick,
  style = {},
}: {
  icon: string;
  tip: string;
  onClick: () => void;
  style?: React.CSSProperties;
}) {
  return (
    <button
      title={tip}
      onClick={onClick}
      style={{
        width: 26,
        height: 26,
        borderRadius: 4,
        border: 'none',
        cursor: 'pointer',
        background: 'transparent',
        color: '#9ca3af',
        fontSize: 13,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      {icon}
    </button>
  );
}
