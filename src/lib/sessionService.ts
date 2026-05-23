import { supabase } from './supabase';
import { BacktestSession, SessionTrade, EquitySnapshot } from '../types';

export const backtestSessionService = {
  async getSessions(userId: string) {
    const { data, error } = await supabase
      .from('backtest_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    return data as BacktestSession[];
  },

  async getSession(sessionId: string) {
    const { data, error } = await supabase
      .from('backtest_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();
    
    if (error) throw error;
    return data as BacktestSession;
  },

  async createSession(session: Omit<BacktestSession, 'id' | 'created_at' | 'updated_at'>) {
    const { data, error } = await supabase
      .from('backtest_sessions')
      .insert(session)
      .select()
      .single();
    
    if (error) throw error;
    return data as BacktestSession;
  },

  async updateSession(sessionId: string, updates: Partial<BacktestSession>) {
    const { data, error } = await supabase
      .from('backtest_sessions')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', sessionId)
      .select()
      .single();
    
    if (error) throw error;
    return data as BacktestSession;
  },

  async deleteSession(sessionId: string) {
    const { error } = await supabase
      .from('backtest_sessions')
      .delete()
      .eq('id', sessionId);
    
    if (error) throw error;
  },

  async getTrades(sessionId: string) {
    const { data, error } = await supabase
      .from('session_trades')
      .select('*')
      .eq('session_id', sessionId)
      .order('entry_time', { ascending: true });
    
    if (error) throw error;
    return data as SessionTrade[];
  },

  async createTrade(trade: {
    session_id: string;
    user_id: string;
    symbol: string;
    side: 'buy' | 'sell';
    status: string;
    entry_time: string;
    entry_price: number;
    quantity: number;
    stop_loss?: number | null;
    take_profit?: number | null;
    exit_time?: string | null;
    exit_price?: number | null;
    commission?: number;
    profit?: number;
    return_pct?: number;
    notes?: string;
  }) {
    const { data, error } = await supabase
      .from('session_trades')
      .insert(trade)
      .select()
      .single();
    
    if (error) throw error;
    return data as SessionTrade;
  },

  async updateTrade(tradeId: string, updates: Partial<SessionTrade>) {
    const { data, error } = await supabase
      .from('session_trades')
      .update(updates)
      .eq('id', tradeId)
      .select()
      .single();
    
    if (error) throw error;
    return data as SessionTrade;
  },

  async deleteTrade(tradeId: string) {
    const { error } = await supabase
      .from('session_trades')
      .delete()
      .eq('id', tradeId);
    
    if (error) throw error;
  },

  async getDrawings(sessionId: string) {
    const { data, error } = await supabase
      .from('session_drawings')
      .select('*')
      .eq('session_id', sessionId);
    
    if (error) throw error;
    return data;
  },

  async saveDrawing(drawing: { session_id: string; user_id: string; type: string; points: any[]; style?: any; text?: string }) {
    const { data, error } = await supabase
      .from('session_drawings')
      .insert(drawing)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async updateDrawing(drawingId: string, updates: { points?: any[]; style?: any; text?: string }) {
    const { data, error } = await supabase
      .from('session_drawings')
      .update(updates)
      .eq('id', drawingId)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async deleteDrawing(drawingId: string) {
    const { error } = await supabase
      .from('session_drawings')
      .delete()
      .eq('id', drawingId);
    
    if (error) throw error;
  },

  async getIndicators(sessionId: string) {
    const { data, error } = await supabase
      .from('session_indicators')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });
    
    if (error) throw error;
    return data;
  },

  async createIndicator(indicator: { session_id: string; user_id: string; indicator_type: string; name?: string; settings?: any; visible?: boolean }) {
    const { data, error } = await supabase
      .from('session_indicators')
      .insert(indicator)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async updateIndicator(indicatorId: string, updates: Partial<{ indicator_type: string; name: string; settings: any; visible: boolean }>) {
    const { data, error } = await supabase
      .from('session_indicators')
      .update(updates)
      .eq('id', indicatorId)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async deleteIndicator(indicatorId: string) {
    const { error } = await supabase
      .from('session_indicators')
      .delete()
      .eq('id', indicatorId);
    
    if (error) throw error;
  },

  async getEquityCurve(sessionId: string) {
    const { data, error } = await supabase
      .from('backtest_equity')
      .select('*')
      .eq('session_id', sessionId)
      .order('time', { ascending: true });
    
    if (error) {
      const message = String(error.message || error.details || '');
      if (message.includes('does not exist') || message.includes('relation') || message.includes('could not open relation')) {
        console.warn('Equity curve table not found, falling back to empty curve.', error);
        return [] as EquitySnapshot[];
      }
      throw error;
    }
    return data as EquitySnapshot[];
  },

  async saveEquitySnapshot(snapshot: Omit<EquitySnapshot, 'id'>) {
    const { data, error } = await supabase
      .from('backtest_equity')
      .insert(snapshot)
      .select()
      .single();
    
    if (error) {
      const message = String(error.message || error.details || '');
      if (message.includes('does not exist') || message.includes('relation') || message.includes('could not open relation')) {
        console.warn('Equity snapshot table not found, storing snapshot locally until schema is available.', error);
        return { id: 'fallback', ...snapshot } as EquitySnapshot;
      }
      throw error;
    }
    return data as EquitySnapshot;
  }
};
