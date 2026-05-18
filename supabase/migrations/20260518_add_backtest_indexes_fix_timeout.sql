-- Add missing indexes to fix statement timeout on backtest session creation
-- The RLS policy evaluation requires efficient index lookups on user_id columns

-- Indexes for backtest_sessions
CREATE INDEX IF NOT EXISTS idx_backtest_sessions_user_id ON backtest_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_backtest_sessions_user_symbol_timeframe ON backtest_sessions(user_id, symbol, timeframe);

-- Indexes for session_trades
CREATE INDEX IF NOT EXISTS idx_session_trades_user_id ON session_trades(user_id);
CREATE INDEX IF NOT EXISTS idx_session_trades_session_id ON session_trades(session_id);
CREATE INDEX IF NOT EXISTS idx_session_trades_user_session ON session_trades(user_id, session_id);

-- Indexes for session_drawings
CREATE INDEX IF NOT EXISTS idx_session_drawings_user_id ON session_drawings(user_id);
CREATE INDEX IF NOT EXISTS idx_session_drawings_session_id ON session_drawings(session_id);
CREATE INDEX IF NOT EXISTS idx_session_drawings_user_session ON session_drawings(user_id, session_id);

-- Indexes for session_indicators
CREATE INDEX IF NOT EXISTS idx_session_indicators_user_id ON session_indicators(user_id);
CREATE INDEX IF NOT EXISTS idx_session_indicators_session_id ON session_indicators(session_id);
CREATE INDEX IF NOT EXISTS idx_session_indicators_user_session ON session_indicators(user_id, session_id);

-- Indexes for candles table
CREATE INDEX IF NOT EXISTS idx_candles_user_id ON candles(user_id);
CREATE INDEX IF NOT EXISTS idx_candles_user_symbol_timeframe_time ON candles(user_id, symbol, timeframe, time);

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
