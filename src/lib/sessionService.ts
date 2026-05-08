import { supabase } from './supabase';
import { BacktestSession, SessionTrade } from '../types';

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

  async createTrade(trade: Omit<SessionTrade, 'id' | 'created_at'>) {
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

  async getDrawings(sessionId: string) {
    const { data, error } = await supabase
      .from('session_drawings')
      .select('*')
      .eq('session_id', sessionId);
    
    if (error) throw error;
    return data;
  },

  async saveDrawing(drawing: { session_id: string; user_id: string; type: string; points: any; style: any; text?: string }) {
    const { data, error } = await supabase
      .from('session_drawings')
      .insert(drawing)
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async updateDrawing(drawingId: string, updates: { points?: any; style?: any; text?: string }) {
    const { data, error } = await supabase
      .from('session_drawings')
      .update({ ...updates, updated_at: new Date().toISOString() })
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
      .eq('session_id', sessionId);
    
    if (error) throw error;
    return data;
  },

  async upsertIndicator(indicator: { session_id: string; user_id: string; indicator_type: string; settings: any; visible?: boolean }) {
    const { data, error } = await supabase
      .from('session_indicators')
      .upsert(indicator, { onConflict: 'session_id,indicator_type' })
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
  }
};
