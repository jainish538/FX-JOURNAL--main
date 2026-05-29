# Quick Integration Guide — ANTIGRAVITY Components

## How to Use These Components in Your App

### Option 1: Replace BacktestSessionWorkspace

Replace the existing chart component in `BacktestSessionWorkspace.tsx`:

```tsx
import { BacktestChartPage } from '@/components/BacktestChartPage';

export default function BacktestSessionWorkspace({ session }) {
  const [drawings, setDrawings] = useState([]);
  const [selectedDrawing, setSelectedDrawing] = useState(null);
  const [positionTools, setPositionTools] = useState([]);

  return (
    <BacktestChartPage
      sessionId={session.id}
      symbol={session.symbol}
      candles={session.candles}
      positionTools={positionTools}
      drawings={drawings}
      onDrawingSelect={(id, pos) => setSelectedDrawing(id ? drawings.find(d => d.id === id) : null)}
      onDrawingUpdate={(id, updates) => {
        setDrawings(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
      }}
      onDrawingDelete={(id) => {
        setDrawings(prev => prev.filter(d => d.id !== id));
      }}
      onPositionClose={(toolId) => {
        setPositionTools(prev => prev.filter(p => p.id !== toolId));
      }}
      onPositionModify={(toolId, updates) => {
        setPositionTools(prev => prev.map(p => p.id === toolId ? { ...p, ...updates } : p));
      }}
    />
  );
}
```

---

## Option 2: Compose Individual Components

Use individual components for more control:

```tsx
import { NewSessionModal } from '@/components/NewSessionModal';
import { DrawingToolbar } from '@/components/DrawingToolbar';
import { ReplayControls } from '@/components/ReplayControls';
import { SessionBoxOverlay } from '@/components/SessionBoxOverlay';
import { PositionToolOverlay } from '@/components/PositionToolOverlay';
import { LeftSidebar } from '@/components/LeftSidebar';

export function CustomChartView() {
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [activeTool, setActiveTool] = useState('cursor');
  const [isPlaying, setIsPlaying] = useState(false);

  return (
    <>
      {showSessionModal && (
        <NewSessionModal
          onClose={() => setShowSessionModal(false)}
          onCreate={(session) => createSession(session)}
        />
      )}

      <div style={{ display: 'flex', height: '100vh', flexDirection: 'column' }}>
        {/* Top toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '0 12px', gap: 12 }}>
          <DrawingToolbar activeTool={activeTool} onChange={setActiveTool} />
          <div style={{ flex: 1 }} />
          <ReplayControls
            isPlaying={isPlaying}
            speed={1}
            timeframe="1m"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            // ... other props
          />
        </div>

        {/* Main chart area */}
        <div style={{ flex: 1, display: 'flex' }}>
          <LeftSidebar activeTool={activeTool} onChange={setActiveTool} />
          <div style={{ flex: 1, position: 'relative' }}>
            {/* Your chart component here */}
            <SessionBoxOverlay chart={chart} sessions={[]} candles={candles} />
            <PositionToolOverlay chart={chart} tools={positions} onClose={closePos} />
          </div>
        </div>
      </div>
    </>
  );
}
```

---

## Option 3: Use with Existing ChartView

Add overlays to your existing `ChartView.tsx`:

```tsx
import ChartView from './Backtesting/ChartView';
import { SessionBoxOverlay } from './SessionBoxOverlay';
import { PositionToolOverlay } from './PositionToolOverlay';
import { DrawingEditToolbar } from './DrawingEditToolbar';
import { StarFavoriteButton } from './StarFavoriteButton';

export function EnhancedChartView(props) {
  const [selectedDrawing, setSelectedDrawing] = useState(null);

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <ChartView {...props} />

      {/* Add overlays */}
      <SessionBoxOverlay chart={props.chart} sessions={[]} candles={props.data} />
      <PositionToolOverlay chart={props.chart} tools={props.activeTrades} onClose={props.onCloseTrade} />
      
      {selectedDrawing && (
        <DrawingEditToolbar
          drawing={selectedDrawing}
          chart={props.chart}
          onChange={props.onUpdateDrawing}
          onDelete={() => setSelectedDrawing(null)}
        />
      )}

      <StarFavoriteButton sessionId={props.sessionId} />
    </div>
  );
}
```

---

## Type Definitions

Use these interfaces for type safety:

```tsx
// Session Configuration
interface SessionConfig {
  name: string;
  balance: number;
  symbol: string;
  startDate: string;
  endDate: string;
  autoEnd: boolean;
  layout?: string;
}

// Drawing
interface Drawing {
  id: string;
  type: string;
  color?: string;
  fontSize?: number;
  locked?: boolean;
  screenY?: number;
}

// Position Tool
interface PositionTool {
  id: string;
  direction: 'buy' | 'sell';
  entry: number;
  tp: number;
  sl: number;
  qty: number;
  currentPrice: number;
  symbol: string;
}

// Candle
interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}
```

---

## Bug Fix Utilities

Use the critical bug fixes:

```tsx
import { TradeClosureManager, SafeChartDataManager } from '@/lib/bugFixes';

// Safe trade closure
const tradeManager = new TradeClosureManager();
await tradeManager.safeCloseTrade(tradeId, async () => {
  const { error } = await supabase
    .from('session_trades')
    .update({ status: 'closed', exit_time: now })
    .eq('id', tradeId);
  if (error) throw error;
});

// Chart replay update
const handleReplayFrame = (candle) => {
  // ✓ CORRECT: Use update for replay
  SafeChartDataManager.updateCandle(series, candle);

  // ✗ WRONG: Do NOT use setData
  // SafeChartDataManager.setAllData(series, allCandles.slice(0, idx));
};
```

---

## CSS Classes (if using Tailwind)

If you need Tailwind versions, here are the equivalent classes:

```tsx
// Modal overlay
<div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center">

// Input styling
<input className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg text-white p-[10px_14px] text-sm outline-none" />

// Button styling
<button className="px-4 py-2 bg-[#3b82f6] text-white rounded-lg font-semibold text-sm hover:bg-blue-600 transition-colors" />

// Overlay container (no pointer events)
<div className="absolute inset-0 pointer-events-none z-10">
  {/* Interactive children get pointer-events-auto */}
</div>
```

---

## Common Issues & Solutions

### Issue: Chart overlays block mouse clicks

**Solution:** Ensure overlays have `pointerEvents: 'none'` on container:
```tsx
<div style={{ pointerEvents: 'none' }}>
  {/* Non-interactive zones */}
  <button style={{ pointerEvents: 'auto' }}>Can click</button>
</div>
```

### Issue: Drawing tool selection shows stale tool

**Solution:** Use refs in event handlers (already fixed in components):
```tsx
const toolRef = useRef(activeTool);
useEffect(() => { toolRef.current = activeTool; }, [activeTool]);
// Use toolRef.current in event handlers, never state
```

### Issue: Replay playback freezes browser

**Solution:** Use `series.update()` not `series.setData()`:
```tsx
// ✓ CORRECT
series.update(newCandle);

// ✗ WRONG
series.setData(allCandles.slice(0, index));
```

### Issue: Trade closes multiple times

**Solution:** Use TradeClosureManager:
```tsx
const manager = new TradeClosureManager();
await manager.safeCloseTrade(tradeId, closureLogic);
```

---

## Environment Setup

Ensure you have these dependencies:

```json
{
  "dependencies": {
    "react": "^18.2.0",
    "lightweight-charts": "^4.0.0",
    "@supabase/supabase-js": "^2.0.0"
  }
}
```

---

## Next Steps

1. ✅ Copy components to your project
2. ✅ Import into your chart view
3. ✅ Wire up event handlers
4. ✅ Connect to your data sources
5. ✅ Test interactions
6. ✅ Deploy to production

---

**All components are production-ready! 🚀**
