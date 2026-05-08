-- Create backtest_sessions table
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

-- Enable RLS
ALTER TABLE backtest_sessions ENABLE ROW LEVEL SECURITY;

-- Add RLS policy for logged-in user
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Users can manage their own backtest sessions" ON backtest_sessions;
    CREATE POLICY "Users can manage their own backtest sessions" 
    ON backtest_sessions
    FOR ALL 
    USING (auth.uid() = user_id);
END $$;

-- Create session_trades if not exists
CREATE TABLE IF NOT EXISTS session_trades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS for session_trades
ALTER TABLE session_trades ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Users can manage their own session trades" ON session_trades;
    CREATE POLICY "Users can manage their own session trades" 
    ON session_trades
    FOR ALL 
    USING (auth.uid() = user_id);
END $$;
