-- Create tables for Backtesting and Broker Connections

-- 1. Broker Accounts
CREATE TABLE IF NOT EXISTS broker_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    broker_name TEXT NOT NULL,
    platform TEXT CHECK (platform IN ('MT4', 'MT5')),
    account_number TEXT,
    account_name TEXT,
    server_name TEXT,
    api_token_hash TEXT,
    status TEXT DEFAULT 'pending',
    balance NUMERIC DEFAULT 0,
    equity NUMERIC DEFAULT 0,
    currency TEXT DEFAULT 'USD',
    last_synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Candles Data
CREATE TABLE IF NOT EXISTS candles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    timeframe TEXT NOT NULL,
    time TIMESTAMPTZ NOT NULL,
    open NUMERIC NOT NULL,
    high NUMERIC NOT NULL,
    low NUMERIC NOT NULL,
    close NUMERIC NOT NULL,
    volume NUMERIC DEFAULT 0,
    source TEXT DEFAULT 'csv',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, symbol, timeframe, time)
);

-- 3. Backtests Results
CREATE TABLE IF NOT EXISTS backtests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    symbol TEXT NOT NULL,
    timeframe TEXT NOT NULL,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    starting_balance NUMERIC NOT NULL,
    ending_balance NUMERIC,
    total_profit NUMERIC,
    return_pct NUMERIC,
    win_rate NUMERIC,
    max_drawdown NUMERIC,
    profit_factor NUMERIC,
    trade_count INT,
    strategy JSONB,
    equity_curve JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Backtest Trades
CREATE TABLE IF NOT EXISTS backtest_trades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    backtest_id UUID NOT NULL REFERENCES backtests(id) ON DELETE CASCADE,
    symbol TEXT NOT NULL,
    side TEXT CHECK (side IN ('buy', 'sell')),
    entry_time TIMESTAMPTZ NOT NULL,
    exit_time TIMESTAMPTZ,
    entry_price NUMERIC NOT NULL,
    exit_price NUMERIC,
    quantity NUMERIC NOT NULL,
    profit NUMERIC,
    return_pct NUMERIC,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE broker_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE candles ENABLE ROW LEVEL SECURITY;
ALTER TABLE backtests ENABLE ROW LEVEL SECURITY;
ALTER TABLE backtest_trades ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can manage their own broker accounts" ON broker_accounts
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own candles" ON candles
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own backtests" ON backtests
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own backtest trades" ON backtest_trades
    FOR ALL USING (auth.uid() = user_id);
