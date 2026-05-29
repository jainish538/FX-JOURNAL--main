/**
 * CRITICAL BUG FIXES FOR FX JOURNAL BACKTESTING
 *
 * Bug 1: Duplicate trade prevention
 * Bug 2: Session box overlay blocks chart clicks (pointerEvents)
 * Bug 3: Drawing click handler stale closure
 * Bug 4: Play uses setData not update (causes browser freeze)
 */

import React, { Ref } from 'react';

/**
 * BUG FIX 1: Duplicate Trade Prevention
 * Prevents race conditions where a trade is closed multiple times
 * Use this wrapper for all trade closure operations
 */
export class TradeClosureManager {
  private closingRef: Set<string> = new Set();

  /**
   * Safely close a trade, preventing duplicate closures
   */
  async safeCloseTrade<T>(
    tradeId: string,
    closureCallback: () => Promise<T>
  ): Promise<T | null> {
    if (this.closingRef.has(tradeId)) {
      console.warn(`Trade ${tradeId} is already being closed, skipping duplicate closure`);
      return null;
    }

    this.closingRef.add(tradeId);
    try {
      const result = await closureCallback();
      return result;
    } catch (err) {
      console.error(`Failed to close trade ${tradeId}:`, err);
      throw err;
    } finally {
      this.closingRef.delete(tradeId);
    }
  }

  /**
   * Check if a trade is currently being closed
   */
  isClosing(tradeId: string): boolean {
    return this.closingRef.has(tradeId);
  }

  /**
   * Reset closure state (use with caution)
   */
  reset(): void {
    this.closingRef.clear();
  }
}

/**
 * BUG FIX 2: Chart Overlay Pointer Events
 * Ensures overlays don't block chart interaction
 * All containers use pointerEvents:'none' by default
 * Only interactive elements (handles, buttons) get pointerEvents:'auto'
 */
export const chartOverlayStyles = {
  // Container: doesn't interfere with chart
  container: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    overflow: 'hidden',
    zIndex: 2,
  } as const,

  // Interactive element inside container
  interactive: {
    pointerEvents: 'auto',
  } as const,
};

/**
 * BUG FIX 3: Drawing Click Handler Stale Closure Fix
 * Use a ref to access the current active tool, never use state in event handlers
 */
export function useDrawingToolRef(activeTool: string): React.MutableRefObject<string> {
  const toolRef = React.useRef<string>(activeTool);

  React.useEffect(() => {
    toolRef.current = activeTool;
  }, [activeTool]);

  return toolRef;
}

/**
 * Safe drawing click handler that avoids stale closures
 */
export function createDrawingClickHandler(
  activeToolRef: React.MutableRefObject<string>,
  onDrawing: (toolId: string, point: { x: number; y: number }) => void
) {
  return (e: MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    // Always read from ref, never from closure
    onDrawing(activeToolRef.current, { x, y });
  };
}

/**
 * BUG FIX 4: Chart Replay Data Update
 * During replay, ALWAYS use update() not setData()
 * setData() causes the browser to freeze/lock
 */
export class SafeChartDataManager {
  /**
   * Update chart with a single new candle (use during replay)
   */
  static updateCandle(
    series: any,
    candle: {
      time: number | string;
      open: number;
      high: number;
      low: number;
      close: number;
      volume?: number;
    }
  ): void {
    if (!series) return;

    try {
      // ✓ CORRECT: Use update for single candles during replay
      series.update(candle);
    } catch (err) {
      console.error('Failed to update candle:', err);
    }
  }

  /**
   * Set all data at once (use on initial load only, NOT during replay)
   */
  static setAllData(series: any, candles: any[]): void {
    if (!series || !candles || candles.length === 0) return;

    try {
      // ✓ CORRECT: Use setData only on initial load
      series.setData(candles);
    } catch (err) {
      console.error('Failed to set chart data:', err);
    }
  }

  /**
   * INCORRECT PATTERN (to avoid):
   * ✗ WRONG: During replay do NOT do series.setData(candles.slice(0, idx))
   * This freezes the browser because it re-renders all candles each frame
   */
  static demonstrateWrongPattern(series: any, candles: any[], idx: number): void {
    // ✗ DO NOT USE THIS DURING REPLAY:
    // series.setData(candles.slice(0, idx));
    // Instead, just call update() on the current candle
    const currentCandle = candles[idx];
    this.updateCandle(series, currentCandle);
  }
}

/**
 * USAGE EXAMPLES
 */

// Example 1: Safe trade closure
export async function exampleTradeClosureUsage() {
  const manager = new TradeClosureManager();

  const tradeId = 'trade-123';
  const result = await manager.safeCloseTrade(tradeId, async () => {
    // Your closure logic
    return { success: true };
  });

  if (result) {
    console.log('Trade closed successfully');
  }
}

// Example 2: Chart overlay component structure
export function exampleChartOverlay() {
  return (
    <div style={chartOverlayStyles.container}>
      {/* Non-interactive content here */}
      <div>Background zones (no clicks)</div>

      {/* Interactive elements */}
      <button style={chartOverlayStyles.interactive}>
        Drag handle (can be clicked)
      </button>
    </div>
  );
}

// Example 3: Drawing tool ref usage
export function exampleDrawingToolUsage() {
  const [activeTool, setActiveTool] = React.useState('cursor');
  const toolRef = useDrawingToolRef(activeTool);

  const handleChartClick = (e: React.MouseEvent) => {
    // Always read from toolRef, never from state
    console.log(`Current tool: ${toolRef.current}`);
  };

  return <div onClick={handleChartClick}>Chart Area</div>;
}

// Example 4: Replay data update usage
export function exampleReplayUsage() {
  const seriesRef = React.useRef<any>(null);
  const [allCandles] = React.useState<any[]>([]);
  const [replayIndex, setReplayIndex] = React.useState(0);

  const handleNextFrame = () => {
    // ✓ CORRECT during replay:
    const nextCandle = allCandles[replayIndex + 1];
    SafeChartDataManager.updateCandle(seriesRef.current, nextCandle);
    setReplayIndex((i) => i + 1);

    // ✗ DO NOT do this:
    // seriesRef.current.setData(allCandles.slice(0, replayIndex + 1));
  };

  return null;
}
