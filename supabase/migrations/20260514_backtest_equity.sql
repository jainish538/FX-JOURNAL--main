-- Create backtest_equity table for session equity snapshots
CREATE TABLE IF NOT EXISTS backtest_equity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES backtest_sessions(id) ON DELETE CASCADE,
    trade_id UUID REFERENCES session_trades(id) ON DELETE SET NULL,
    time TIMESTAMPTZ NOT NULL,
    balance NUMERIC NOT NULL,
    equity NUMERIC NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_backtest_equity_session_time ON backtest_equity(session_id, time);

ALTER TABLE backtest_equity ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Users can manage their own backtest equity" ON backtest_equity;
END $$;
CREATE POLICY "Users can manage their own backtest equity" ON backtest_equity
    FOR ALL USING (auth.uid() = user_id);

NOTIFY pgrst, 'reload schema';
