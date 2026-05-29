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
      this._chart.applyOptions({ 
        handleScroll: true, 
        handleScale: true 
      });
      this._container.style.cursor = 'default';
      this._reset();
    }
  }

  private _reset() {
    this._isDrawing = false;
    this._firstPoint = null;
  }

  private _initEventListeners() {
    this._container.addEventListener('mousedown', this._onMouseDown.bind(this));
    this._container.addEventListener('mousemove', this._onMouseMove.bind(this));
  }

  private _getChartPoint(e: MouseEvent): DrawingPoint | null {
    const rect = this._container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const price = this._series.coordinateToPrice(y);
    const time = this._options.getChartTime(this._chart, x);

    if (price === null || time === null) return null;
    return { time, price };
  }

  private _onMouseDown(e: MouseEvent) {
    if (!this._activeTool || e.button !== 0) return;

    const point = this._getChartPoint(e);
    if (!point) return;

    if (!this._isDrawing) {
      // First Click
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
  }
}
