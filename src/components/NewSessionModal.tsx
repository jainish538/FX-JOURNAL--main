import React, { useState } from 'react';

interface NewSessionModalProps {
  onClose: () => void;
  onCreate: (session: SessionConfig) => void;
}

interface SessionConfig {
  name: string;
  balance: number;
  symbol: string;
  startDate: string;
  endDate: string;
  autoEnd: boolean;
  layout?: string;
}

export function NewSessionModal({ onClose, onCreate }: NewSessionModalProps) {
  const [tab, setTab] = useState<'backtest' | 'prop'>('backtest');
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('10000');
  const [symbol, setSymbol] = useState('XAUUSD');
  const [layout, setLayout] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [autoEnd, setAutoEnd] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState<'start' | 'end' | null>(null);

  function addToEndDate(amount: number, unit: 'days' | 'weeks' | 'months') {
    const base = endDate ? new Date(endDate) : new Date(startDate);
    if (unit === 'days') base.setDate(base.getDate() + amount);
    if (unit === 'weeks') base.setDate(base.getDate() + amount * 7);
    if (unit === 'months') base.setMonth(base.getMonth() + amount);
    setEndDate(base.toISOString().slice(0, 16));
  }

  const canCreate = name && symbol && startDate && (endDate || autoEnd);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(0,0,0,0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        style={{
          background: '#111',
          border: '1px solid #222',
          borderRadius: 12,
          padding: '28px',
          width: 520,
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 20,
          }}
        >
          <h2 style={{ color: '#fff', fontSize: 20, fontWeight: 700, margin: 0 }}>
            Create a quick session
          </h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              style={{
                background: '#222',
                border: '1px solid #333',
                borderRadius: 20,
                color: '#9ca3af',
                padding: '6px 14px',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              Advanced session
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: '#6b7280',
                cursor: 'pointer',
                fontSize: 20,
                lineHeight: 1,
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Session type tabs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 2,
            background: '#1a1a1a',
            borderRadius: 8,
            padding: 3,
            marginBottom: 20,
          }}
        >
          <button
            onClick={() => setTab('backtest')}
            style={{
              padding: '10px',
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
              background: tab === 'backtest' ? '#2a2a2a' : 'transparent',
              color: tab === 'backtest' ? '#fff' : '#6b7280',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            Backtesting Session
          </button>
          <button
            onClick={() => setTab('prop')}
            style={{
              padding: '10px',
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
              background: tab === 'prop' ? '#2a2a2a' : 'transparent',
              color: '#6b7280',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            Prop Firm Session
            <span
              style={{
                background: '#3b5bdb',
                color: '#fff',
                fontSize: 10,
                padding: '2px 6px',
                borderRadius: 4,
              }}
            >
              ✦ Pro
            </span>
          </button>
        </div>

        {/* Name */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelSt}>Name *</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. gold"
            style={inputSt}
          />
        </div>

        {/* Account Balance */}
        <div style={{ marginBottom: 16 }}>
          <label style={labelSt}>Account Balance *</label>
          <div style={{ position: 'relative' }}>
            <span
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: 14,
              }}
            >
              $
            </span>
            <input
              type="number"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              style={{ ...inputSt, paddingLeft: 28 }}
            />
            <div
              style={{
                position: 'absolute',
                right: 8,
                top: 0,
                bottom: 0,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <button
                onClick={() => setBalance((b) => String(Number(b) + 1000))}
                style={arrowBtn}
              >
                ▲
              </button>
              <button
                onClick={() => setBalance((b) => String(Math.max(0, Number(b) - 1000)))}
                style={arrowBtn}
              >
                ▼
              </button>
            </div>
          </div>
        </div>

        {/* Assets */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <label style={labelSt}>Assets *</label>
            <button
              style={{
                background: 'none',
                border: 'none',
                color: '#3b82f6',
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              Request asset
            </button>
          </div>
          <div
            style={{
              ...inputSt,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 4,
              alignItems: 'center',
              minHeight: 44,
              cursor: 'text',
            }}
          >
            {symbol && (
              <span
                style={{
                  background: '#1a3a5c',
                  color: '#3b82f6',
                  borderRadius: 4,
                  padding: '3px 8px',
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                ✓ {symbol}
                <button
                  onClick={() => setSymbol('')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#6b7280',
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  ⊗
                </button>
              </span>
            )}
            <input
              placeholder={symbol ? '' : 'Type to search for assets'}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#fff',
                fontSize: 13,
                outline: 'none',
                flex: 1,
                minWidth: 120,
              }}
              onFocus={() => {
                /* show dropdown */
              }}
            />
          </div>
        </div>

        {/* Chart Layout */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <label style={labelSt}>Select Chart Layout (Optional)</label>
            <span style={{ color: '#6b7280', fontSize: 12 }}>ⓘ</span>
          </div>
          <select value={layout} onChange={(e) => setLayout(e.target.value)} style={inputSt}>
            <option value="">Select layout...</option>
            <option value="1">Single Chart</option>
            <option value="2">2 Charts</option>
            <option value="4">4 Charts</option>
          </select>
        </div>

        {/* Dates */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div>
            <label style={labelSt}>Initial Date *</label>
            <div style={{ position: 'relative' }}>
              <input
                value={startDate}
                placeholder="MM/DD/YYYY HH:mm"
                onChange={(e) => setStartDate(e.target.value)}
                style={inputSt}
              />
              <button
                onClick={() => setShowDatePicker('start')}
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#6b7280',
                  cursor: 'pointer',
                }}
              >
                📅
              </button>
            </div>
            <div style={{ fontSize: 11, color: '#6b7280', marginTop: 3 }}>Min: Jan 2, 2015</div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label style={labelSt}>End Date *</label>
              <div style={{ display: 'flex', gap: 4 }}>
                {[
                  { l: '+1D', a: 1, u: 'days' },
                  { l: '+1W', a: 1, u: 'weeks' },
                  { l: '+1M', a: 1, u: 'months' },
                ].map((q) => (
                  <button
                    key={q.l}
                    onClick={() => addToEndDate(q.a, q.u as any)}
                    style={{
                      background: '#222',
                      border: '1px solid #333',
                      borderRadius: 12,
                      color: '#9ca3af',
                      padding: '2px 8px',
                      cursor: 'pointer',
                      fontSize: 11,
                    }}
                  >
                    {q.l}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ position: 'relative' }}>
              <input
                value={endDate}
                placeholder="MM/DD/YYYY HH:mm"
                onChange={(e) => setEndDate(e.target.value)}
                style={inputSt}
              />
              <button
                onClick={() => setShowDatePicker('end')}
                style={{
                  position: 'absolute',
                  right: 36,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#6b7280',
                  cursor: 'pointer',
                }}
              >
                📅
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <input type="checkbox" checked={false} style={{ accentColor: '#3b82f6' }} />
              <span style={{ fontSize: 11, color: '#6b7280' }}>Random</span>
            </div>
            <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>Max: May 23, 2026</div>
          </div>
        </div>

        {/* Auto-update end date toggle */}
        <div
          style={{
            background: '#1a1a1a',
            border: '1px solid #222',
            borderRadius: 8,
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 24,
          }}
        >
          <button
            onClick={() => setAutoEnd((p) => !p)}
            style={{
              width: 40,
              height: 22,
              borderRadius: 11,
              border: 'none',
              cursor: 'pointer',
              background: autoEnd ? '#3b82f6' : '#333',
              position: 'relative',
              transition: 'background 0.2s',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: 2,
                left: autoEnd ? 20 : 2,
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: '#fff',
                transition: 'left 0.2s',
              }}
            />
          </button>
          <span style={{ color: '#9ca3af', fontSize: 13 }}>Auto-update end date</span>
          <span style={{ color: '#6b7280', fontSize: 12 }}>ⓘ</span>
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button
            onClick={onClose}
            style={{
              padding: '10px 20px',
              background: 'transparent',
              border: 'none',
              color: '#9ca3af',
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            Cancel
          </button>
          <button
            disabled={!canCreate}
            onClick={() =>
              onCreate({
                name,
                balance: Number(balance),
                symbol,
                startDate,
                endDate,
                autoEnd,
                layout,
              })
            }
            style={{
              padding: '10px 24px',
              background: canCreate ? '#3b82f6' : '#1f2937',
              border: 'none',
              borderRadius: 8,
              color: canCreate ? '#fff' : '#4b5563',
              cursor: canCreate ? 'pointer' : 'not-allowed',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            Create session
          </button>
        </div>
      </div>

      {/* Date Picker Popup */}
      {showDatePicker && (
        <DatePickerPopup
          value={showDatePicker === 'start' ? startDate : endDate}
          onChange={(v) => {
            if (showDatePicker === 'start') {
              setStartDate(v);
            } else {
              setEndDate(v);
            }
            setShowDatePicker(null);
          }}
          onClose={() => setShowDatePicker(null)}
        />
      )}
    </div>
  );
}

function DatePickerPopup({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<'years' | 'months' | 'days'>('years');
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());
  const [day, setDay] = useState(new Date().getDate());
  const [hour, setHour] = useState(9);
  const [min, setMin] = useState(0);

  const yearStart = Math.floor(year / 10) * 10;

  function confirm() {
    const d = new Date(year, month, day, hour, min);
    onChange(d.toISOString().slice(0, 16).replace('T', ' '));
  }

  return (
    <div
      style={{
        position: 'absolute',
        zIndex: 10000,
        background: '#111',
        border: '1px solid #222',
        borderRadius: 10,
        padding: 16,
        width: 260,
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
      }}
    >
      {/* Year grid view */}
      {view === 'years' && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <button onClick={() => setYear((y) => y - 10)} style={navBtn}>
              ‹
            </button>
            <span style={{ color: '#fff', fontWeight: 700 }}>
              {yearStart} - {yearStart + 9}
            </span>
            <button onClick={() => setYear((y) => y + 10)} style={navBtn}>
              ›
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {Array.from({ length: 10 }, (_, i) => yearStart + i).map((y) => (
              <button
                key={y}
                onClick={() => {
                  setYear(y);
                  setView('months');
                }}
                style={{
                  padding: '10px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  background: y === year ? '#3b82f6' : 'transparent',
                  color: y > new Date().getFullYear() ? '#374151' : '#fff',
                  fontSize: 14,
                }}
              >
                {y}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Month calendar view */}
      {(view === 'months' || view === 'days') && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <button
              onClick={() => {
                if (month === 0) {
                  setMonth(11);
                  setYear((y) => y - 1);
                } else {
                  setMonth((m) => m - 1);
                }
              }}
              style={navBtn}
            >
              ‹
            </button>
            <button
              onClick={() => setView('years')}
              style={{
                background: 'none',
                border: 'none',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
                fontSize: 14,
              }}
            >
              {new Date(year, month).toLocaleString('default', { month: 'long' })} {year}
            </button>
            <button
              onClick={() => {
                if (month === 11) {
                  setMonth(0);
                  setYear((y) => y + 1);
                } else {
                  setMonth((m) => m + 1);
                }
              }}
              style={navBtn}
            >
              ›
            </button>
          </div>

          {/* Day grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7,1fr)',
              gap: 2,
              marginBottom: 8,
            }}
          >
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div
                key={d}
                style={{
                  textAlign: 'center',
                  color: '#6b7280',
                  fontSize: 11,
                  padding: 4,
                }}
              >
                {d}
              </div>
            ))}
            {(() => {
              const firstDay = new Date(year, month, 1).getDay();
              const daysInMonth = new Date(year, month + 1, 0).getDate();
              const cells = [];
              for (let i = 0; i < firstDay; i++) cells.push(<div key={`e${i}`} />);
              for (let d = 1; d <= daysInMonth; d++) {
                const isSelected = d === day;
                cells.push(
                  <button
                    key={d}
                    onClick={() => {
                      setDay(d);
                      setView('days');
                    }}
                    style={{
                      padding: '6px 2px',
                      borderRadius: 4,
                      border: 'none',
                      cursor: 'pointer',
                      background: isSelected ? '#3b82f6' : 'transparent',
                      color: isSelected ? '#fff' : '#d1d5db',
                      fontSize: 13,
                    }}
                  >
                    {d}
                  </button>
                );
              }
              return cells;
            })()}
          </div>

          {/* Time picker */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 8,
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <button onClick={() => setHour((h) => (h + 1) % 24)} style={arrowBtn}>
                ▲
              </button>
              <span
                style={{
                  color: '#fff',
                  fontSize: 18,
                  fontWeight: 700,
                  minWidth: 28,
                  textAlign: 'center',
                }}
              >
                {String(hour).padStart(2, '0')}
              </span>
              <button onClick={() => setHour((h) => (h - 1 + 24) % 24)} style={arrowBtn}>
                ▼
              </button>
            </div>
            <span style={{ color: '#fff', fontSize: 18 }}>:</span>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <button onClick={() => setMin((m) => (m + 5) % 60)} style={arrowBtn}>
                ▲
              </button>
              <span
                style={{
                  color: '#fff',
                  fontSize: 18,
                  fontWeight: 700,
                  minWidth: 28,
                  textAlign: 'center',
                }}
              >
                {String(min).padStart(2, '0')}
              </span>
              <button onClick={() => setMin((m) => (m - 5 + 60) % 60)} style={arrowBtn}>
                ▼
              </button>
            </div>
          </div>
        </>
      )}

      <div
        style={{
          fontSize: 12,
          color: '#9ca3af',
          textAlign: 'center',
          marginBottom: 8,
        }}
      >
        {new Date(year, month, day, hour, min).toLocaleString()}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={() => {
            const n = new Date();
            setYear(n.getFullYear());
            setMonth(n.getMonth());
            setDay(n.getDate());
            setHour(n.getHours());
            setMin(n.getMinutes());
            setView('days');
          }}
          style={{
            flex: 1,
            padding: '8px',
            background: '#3b82f6',
            border: 'none',
            borderRadius: 6,
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Today
        </button>
        <button
          onClick={confirm}
          style={{
            flex: 1,
            padding: '8px',
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: 6,
            color: '#9ca3af',
            cursor: 'pointer',
          }}
        >
          Apply
        </button>
      </div>
    </div>
  );
}

const labelSt: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  color: '#9ca3af',
  marginBottom: 6,
  fontWeight: 500,
};

const inputSt: React.CSSProperties = {
  width: '100%',
  background: '#1a1a1a',
  border: '1px solid #2a2a2a',
  borderRadius: 8,
  color: '#fff',
  padding: '10px 14px',
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
};

const arrowBtn: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#6b7280',
  cursor: 'pointer',
  fontSize: 10,
  lineHeight: 1,
  padding: 1,
};

const navBtn: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#9ca3af',
  cursor: 'pointer',
  fontSize: 18,
  padding: '0 8px',
};
