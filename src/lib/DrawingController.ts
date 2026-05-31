import { IChartApi, ISeriesApi } from 'lightweight-charts';

export type DrawingToolType = 'Trend Line' | 'Ray' | 'Arrow' | 'Horizontal Line' | 'Horizontal Ray' | 'Vertical Line' | 'Rectangle' | 'Circle' | 'Crosshair' | 'Fib Retracement' | 'Text' | 'Long Position' | 'Short Position';

export interface DrawingPoint {
  time: any;
  price: number;
}

export interface DrawingControllerOptions {
  onDrawStart?: (point: DrawingPoint) => void;
  onDrawMove?: (points: DrawingPoint[]) => void;
  onDrawEnd?: (points: DrawingPoint[]) => void;
  getChartTime: (chart: IChartApi, x: number) => any;
}

export class DrawingController {
  private _chart: IChartApi;
  private _series: ISeriesApi<any>;
  private _container: HTMLElement;
  private _activeTool: DrawingToolType | null = null;
  private _isDrawing = false;
  private _firstPoint: DrawingPoint | null = null;
  private _options: DrawingControllerOptions;

  constructor(chart: IChartApi, series: ISeriesApi<any>, container: HTMLElement, options: DrawingControllerOptions) {
    this._chart = chart;
    this._series = series;
    this._container = container;
    this._options = options;
    this._initEventListeners();
  }

  public setMode(toolType: DrawingToolType | null) {
    this._activeTool = toolType;
    if (toolType) {
      // Disable chart default dragging/panning behavior while drawing
      this._chart.applyOptions({ 
        handleScroll: false, 
        handleScale: false
      });
      this._container.style.cursor = 'crosshair';
    } else {
      this.reset();
    }
  }

  public reset() {
    this._isDrawing = false;
    this._firstPoint = null;
    this._activeTool = null;
    
    // Check if chart is destroyed before applying options
    try {
      this._chart.applyOptions({ 
        handleScroll: true, 
        handleScale: true
      });
    } catch (e) {
      // ignore
    }
    this._container.style.cursor = 'default';
  }

  private _initEventListeners() {
    this._container.addEventListener('mousedown', this._onMouseDown.bind(this), { capture: true, passive: false });
    this._container.addEventListener('mousemove', this._onMouseMove.bind(this), { capture: true, passive: false });
    
    // Add escape key listener to window to cancel drawing
    this._onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this._activeTool) {
        this.reset();
        this._options.onDrawEnd?.([]); // End with empty points to cancel
      }
    };
    window.addEventListener('keydown', this._onKeyDown, { capture: true, passive: false });
  }

  private _onKeyDown: ((e: KeyboardEvent) => void) | null = null;

  private _getChartPoint(e: MouseEvent): DrawingPoint | null {
    const rect = this._container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let price = (this._series as any).coordinateToPrice(y) as number | null;
    const time = this._options.getChartTime(this._chart, x);

    // Fallback: try chart price scale if series coordinateToPrice returns null
    if (price === null || price === undefined) {
      try {
        const ps = (this._chart as any).priceScale && (this._chart as any).priceScale('right');
        if (ps && typeof ps.coordinateToPrice === 'function') {
          price = ps.coordinateToPrice(y) as number | null;
        }
      } catch (err) {
        // ignore
      }
    }

    // Final fallback: use last known series value if available so clicks outside exact plot still place
    if ((price === null || price === undefined) && (this._series as any).lastValue) {
      try {
        const last = (this._series as any).lastValue();
        if (last && typeof last.price === 'number') price = last.price;
      } catch (err) {
        // ignore
      }
    }

    if (price === null || price === undefined || time === null) return null;
    return { time, price };
  }

  // Tools that complete on a single click
  private static ONE_CLICK_TOOLS: DrawingToolType[] = ['Long Position', 'Short Position'];

  private _onMouseDown(e: MouseEvent) {
    if (!this._activeTool || e.button !== 0) return;

    const point = this._getChartPoint(e);
    if (!point) return;

    const isOneClick = DrawingController.ONE_CLICK_TOOLS.includes(this._activeTool);

    if (isOneClick) {
      // Single-click placement: fire onDrawStart and immediately reset
      this._options.onDrawStart?.(point);
      this.reset();
    } else if (!this._isDrawing) {
      // First Click of two-click tools
      this._isDrawing = true;
      this._firstPoint = point;
      this._options.onDrawStart?.(point);
    } else {
      // Second Click - Finalize
      const points = [this._firstPoint!, point];
      this._options.onDrawEnd?.(points);
      this.setMode(null);
    }

    // Prevent chart from focusing or doing other things
    e.preventDefault();
    e.stopPropagation();
  }

  private _onMouseMove(e: MouseEvent) {
    if (!this._activeTool || !this._isDrawing || !this._firstPoint) return;

    const point = this._getChartPoint(e);
    if (!point) return;

    // Report points for preview
    this._options.onDrawMove?.([this._firstPoint, point]);

    // Force re-render if using internal model (as per user template)
    if ((this._chart as any).model && typeof (this._chart as any).model().updatePage === 'function') {
      (this._chart as any).model().updatePage();
    }
  }

  public destroy() {
    this._container.removeEventListener('mousedown', this._onMouseDown);
    this._container.removeEventListener('mousemove', this._onMouseMove);
    if (this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    this.reset();
  }
}
