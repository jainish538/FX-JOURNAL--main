-- Complete Backtesting Schema Migration

-- 1. backtest_sessions
CREATE TABLE IF NOT EXISTS backtest_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    symbol TEXT NOT NULL,
    market_type TEXT,
    timeframe TEXT NOT NULL,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    starting_balance NUMERIC NOT NULL,
    current_balance NUMERIC NOT NULL,
    currency TEXT DEFAULT 'USD',
    risk_per_trade NUMERIC DEFAULT 1,
    risk_per_trade_pct NUMERIC DEFAULT 1,
    spread NUMERIC DEFAULT 0,
    commission NUMERIC DEFAULT 0,
    slippage NUMERIC DEFAULT 0,
    mode TEXT DEFAULT 'manual',
    status TEXT DEFAULT 'active',
    current_candle_index INT DEFAULT 0,
    current_candle_time TIMESTAMPTZ,
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. session_trades
CREATE TABLE IF NOT EXISTS session_trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES backtest_sessions(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
    status TEXT DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    entry_time TIMESTAMPTZ NOT NULL,
    exit_time TIMESTAMPTZ,
    entry_price NUMERIC NOT NULL,
    exit_price NUMERIC,
    quantity NUMERIC NOT NULL,
    stop_loss NUMERIC,
    take_profit NUMERIC,
    commission NUMERIC DEFAULT 0,
    profit NUMERIC DEFAULT 0,
    return_pct NUMERIC DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. session_drawings
CREATE TABLE IF NOT EXISTS session_drawings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES backtest_sessions(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    points JSONB NOT NULL,
    style JSONB DEFAULT '{}'::jsonb,
    text TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. session_indicators
CREATE TABLE IF NOT EXISTS session_indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES backtest_sessions(id) ON DELETE CASCADE,
    indicator_type TEXT NOT NULL,
    name TEXT,
    settings JSONB DEFAULT '{}'::jsonb,
    visible BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Ensure candles table
CREATE TABLE IF NOT EXISTS candles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    market_type TEXT,
    timeframe TEXT NOT NULL,
    time TIMESTAMPTZ NOT NULL,
    open NUMERIC NOT NULL,
    high NUMERIC NOT NULL,
    low NUMERIC NOT NULL,
    close NUMERIC NOT NULL,
    volume NUMERIC,
    source TEXT DEFAULT 'csv',
    source_file_path TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Add Unique Constraint to Candles (handles existing data safely)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'candles_user_id_symbol_timeframe_time_key'
    ) THEN
        ALTER TABLE candles ADD CONSTRAINT candles_user_id_symbol_timeframe_time_key UNIQUE (user_id, symbol, timeframe, time);
    END IF;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_candles_user_symbol_timeframe_time ON candles(user_id, symbol, timeframe, time);
CREATE INDEX IF NOT EXISTS idx_backtest_sessions_user_symbol_timeframe ON backtest_sessions(user_id, symbol, timeframe);
CREATE INDEX IF NOT EXISTS idx_session_trades_user_session ON session_trades(user_id, session_id);
CREATE INDEX IF NOT EXISTS idx_session_drawings_user_session ON session_drawings(user_id, session_id);
CREATE INDEX IF NOT EXISTS idx_session_indicators_user_session ON session_indicators(user_id, session_id);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'session_indicators_session_id_indicator_type_key'
    ) THEN
        DELETE FROM session_indicators a
        USING session_indicators b
        WHERE a.session_id = b.session_id
          AND a.indicator_type = b.indicator_type
          AND a.created_at < b.created_at;

        ALTER TABLE session_indicators ADD CONSTRAINT session_indicators_session_id_indicator_type_key UNIQUE (session_id, indicator_type);
    END IF;
END $$;

-- Enable RLS
ALTER TABLE backtest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_drawings ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE candles ENABLE ROW LEVEL SECURITY;

-- Setup RLS Policies for backtest_sessions
DO $$ BEGIN DROP POLICY IF EXISTS "Users can manage own backtest_sessions" ON backtest_sessions; END $$;
CREATE POLICY "Users can manage own backtest_sessions" ON backtest_sessions FOR ALL USING (auth.uid() = user_id);

-- Setup RLS Policies for session_trades
DO $$ BEGIN DROP POLICY IF EXISTS "Users can manage own session_trades" ON session_trades; END $$;
CREATE POLICY "Users can manage own session_trades" ON session_trades FOR ALL USING (auth.uid() = user_id);

-- Setup RLS Policies for session_drawings
DO $$ BEGIN DROP POLICY IF EXISTS "Users can manage own session_drawings" ON session_drawings; END $$;
CREATE POLICY "Users can manage own session_drawings" ON session_drawings FOR ALL USING (auth.uid() = user_id);

-- Setup RLS Policies for session_indicators
DO $$ BEGIN DROP POLICY IF EXISTS "Users can manage own session_indicators" ON session_indicators; END $$;
CREATE POLICY "Users can manage own session_indicators" ON session_indicators FOR ALL USING (auth.uid() = user_id);

-- Setup RLS Policies for candles
DO $$ BEGIN DROP POLICY IF EXISTS "Anyone can read candles" ON candles; END $$;
CREATE POLICY "Anyone can read candles" ON candles FOR SELECT USING (true);

DO $$ BEGIN DROP POLICY IF EXISTS "Users can manage own candles" ON candles; END $$;
CREATE POLICY "Users can manage own candles" ON candles FOR ALL USING (auth.uid() = user_id);

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
