-- Backtesting Sessions Schema

-- 1. Backtest Sessions
CREATE TABLE IF NOT EXISTS backtest_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
    risk_per_trade_pct NUMERIC DEFAULT 1,
    spread NUMERIC DEFAULT 0,
    commission NUMERIC DEFAULT 0,
    slippage NUMERIC DEFAULT 0,
    mode TEXT DEFAULT 'manual',
    status TEXT DEFAULT 'active',
    settings JSONB DEFAULT '{}'::jsonb,
    current_candle_time TIMESTAMPTZ,
    current_candle_index INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Session Trades
CREATE TABLE IF NOT EXISTS session_trades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES backtest_sessions(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    side TEXT CHECK (side IN ('buy', 'sell')) NOT NULL,
    status TEXT CHECK (status IN ('open', 'closed')) DEFAULT 'open',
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
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Session Drawings
CREATE TABLE IF NOT EXISTS session_drawings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES backtest_sessions(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    points JSONB NOT NULL,
    style JSONB DEFAULT '{}'::jsonb,
    text TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Session Indicators
CREATE TABLE IF NOT EXISTS session_indicators (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES backtest_sessions(id) ON DELETE CASCADE,
    indicator_type TEXT NOT NULL,
    name TEXT,
    settings JSONB DEFAULT '{}'::jsonb,
    visible BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE backtest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_drawings ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_indicators ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can manage their own backtest sessions" ON backtest_sessions
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own session trades" ON session_trades
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own session drawings" ON session_drawings
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own session indicators" ON session_indicators
    FOR ALL USING (auth.uid() = user_id);
