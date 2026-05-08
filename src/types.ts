import { Time } from 'lightweight-charts';

export type TradeType = 'Long' | 'Short';

export interface DrawingPoint {
  time: Time;
  price: number;
}

export interface Drawing {
  id: string;
  type: string;
  points: DrawingPoint[];
  color: string;
  fillColor?: string;
  lineWidth?: number;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  text?: string;
  textSize?: number;
  symbol?: string;
  stopLoss?: number;
  takeProfit?: number;
  entryPrice?: number;
  visible?: boolean;
  locked?: boolean;
}

export interface TradingSession {
  id: string;
  name: string;
  enabled: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  color: string;
  showRange: boolean;
  showTrendline: boolean;
  showMean: boolean;
  showVWAP: boolean;
  showMaxMin: boolean;
}

export type IndicatorType = 'SMA' | 'EMA' | 'RSI' | 'MACD' | 'BollingerBands' | 'SESSIONS';

export interface IndicatorConfig {
  id: string;
  type: IndicatorType;
  params: Record<string, any>;
  color: string;
  visible: boolean;
}

export interface ActivePosition {
  id: string;
  type: 'Long' | 'Short';
  orderType: 'Market' | 'Limit' | 'Stop' | 'Buy Limit' | 'Sell Limit' | 'Buy Stop' | 'Sell Stop';
  status: 'pending' | 'active' | 'closed';
  asset: string;
  entryPrice: number;
  actualEntryPrice?: number;
  lots: number;
  sl: number;
  tp: number;
  entryTime: number;
  exitTime?: number;
  exitPrice?: number;
  pnl?: number;
}

export interface Strategy {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  timing?: string;
  timezone?: string;
  entry_criteria?: string;
  exit_criteria?: string;
  notes?: string;
}

export interface LoungeMessage {
  id: string;
  created_at: string;
  user_id: string;
  sender_name: string;
  text: string;
  type: 'text' | 'trade' | 'image';
  is_admin: boolean;
  trade_data?: any;
  image_url?: string;
}

export interface Trade {
  id: string;
  symbol: string;
  type: TradeType;
  entryPrice: number;
  exitPrice?: number;
  quantity: number;
  entryDate: string; // ISO string
  exitDate?: string; // ISO string
  pnl?: number;
  status: 'Open' | 'Closed';
  notes?: string;
  emotions?: string[];
  lessonsLearned?: string[];
  rating?: number;
  analysis?: {
    preTrade?: string;
    postTrade?: string;
  };
  riskReward?: string;
  tags?: string[];
  screenshots?: string[];
  executionChecklist?: string[];
  aiSummary?: string;
  strategyId?: string; // Relates to Strategy
  deletedAt?: string; // When the trade was deleted/backed up
}

export type ViewType = 'Dashboard' | 'Trades' | 'Journal' | 'Analysis' | 'Performance' | 'Trade Analysis' | 'Traders Lounge' | 'Tools' | 'Settings' | 'AI Report' | 'Market' | 'AI Assistant' | 'Backtesting';

export interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface BacktestSession {
  id: string;
  user_id: string;
  name: string;
  symbol: string;
  market_type?: string;
  timeframe: string;
  start_date: string;
  end_date: string;
  starting_balance: number;
  current_balance: number;
  currency: string;
  risk_per_trade_pct: number;
  spread: number;
  commission: number;
  slippage: number;
  mode: 'manual' | 'strategy';
  status: 'active' | 'archived';
  settings: any;
  current_candle_time?: string;
  current_candle_index: number;
  created_at: string;
  updated_at: string;
}

export interface SessionTrade {
  id: string;
  session_id: string;
  user_id: string;
  symbol: string;
  side: 'buy' | 'sell';
  status: 'open' | 'closed';
  entry_time: string;
  exit_time?: string;
  entry_price: number;
  exit_price?: number;
  quantity: number;
  stop_loss?: number;
  take_profit?: number;
  commission: number;
  profit: number;
  return_pct: number;
  notes?: string;
  created_at: string;
}
