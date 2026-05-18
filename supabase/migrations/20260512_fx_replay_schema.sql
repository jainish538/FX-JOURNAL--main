-- FX Replay Style Schema Migration

-- 1. Rename or Create backtest_sessions with correct fields
CREATE TABLE IF NOT EXISTS backtest_sessions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  symbol           TEXT NOT NULL DEFAULT 'XAUUSD',
  timeframe        TEXT NOT NULL DEFAULT 'M1',
  starting_balance NUMERIC DEFAULT 10000,
  current_balance  NUMERIC DEFAULT 10000,
  realized_pnl     NUMERIC DEFAULT 0,
  start_date       TIMESTAMPTZ,
  end_date         TIMESTAMPTZ,
  current_time     TIMESTAMPTZ,
  status           TEXT DEFAULT 'active',
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create backtest_trades table
CREATE TABLE IF NOT EXISTS backtest_trades (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id     UUID REFERENCES backtest_sessions(id) ON DELETE CASCADE,
  user_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  symbol         TEXT NOT NULL,
  direction      TEXT NOT NULL,  -- BUY | SELL
  type           TEXT DEFAULT 'MARKET',
  lots           NUMERIC DEFAULT 0.01,
  entry_price    NUMERIC NOT NULL,
  entry_time     TIMESTAMPTZ NOT NULL,
  exit_price     NUMERIC,
  exit_time      TIMESTAMPTZ,
  stop_loss      NUMERIC,
  take_profit    NUMERIC,
  sl_pips        NUMERIC,
  tp_pips        NUMERIC,
  pnl            NUMERIC,
  pnl_pips       NUMERIC,
  risk_reward    NUMERIC,
  close_reason   TEXT,  -- SL_HIT | TP_HIT | MANUAL | PARTIAL
  tags           TEXT[],
  notes          TEXT,
  screenshot_url TEXT,
  checklist_id   UUID,
  status         TEXT DEFAULT 'OPEN',
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create journal_entries table
CREATE TABLE IF NOT EXISTS journal_entries (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  trade_id     UUID REFERENCES backtest_trades(id),
  title        TEXT,
  notes        TEXT,
  screenshot   TEXT,
  tags         TEXT[],
  entry_date   DATE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- RLS
ALTER TABLE backtest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE backtest_trades   ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries   ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN DROP POLICY IF EXISTS "own" ON backtest_sessions; END $$;
CREATE POLICY "own" ON backtest_sessions FOR ALL USING (auth.uid() = user_id);

DO $$ BEGIN DROP POLICY IF EXISTS "own" ON backtest_trades; END $$;
CREATE POLICY "own" ON backtest_trades   FOR ALL USING (auth.uid() = user_id);

DO $$ BEGIN DROP POLICY IF EXISTS "own" ON journal_entries; END $$;
CREATE POLICY "own" ON journal_entries   FOR ALL USING (auth.uid() = user_id);
