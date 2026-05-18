-- ============================================================
-- Creates all missing tables the app needs for backtesting
-- ============================================================

-- 1. backtest_equity (for equity curve)
CREATE TABLE IF NOT EXISTS public.backtest_equity (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID        REFERENCES public.backtest_sessions(id) ON DELETE CASCADE,
  user_id     UUID        REFERENCES auth.users(id) ON DELETE CASCADE,
  trade_id    UUID,
  time        TIMESTAMPTZ NOT NULL,
  balance     NUMERIC     NOT NULL,
  equity      NUMERIC     NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.backtest_equity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own equity" ON public.backtest_equity
  FOR ALL USING (auth.uid() = user_id);

-- 2. backtest_sessions (if not exists)
CREATE TABLE IF NOT EXISTS public.backtest_sessions (
  id               UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID    REFERENCES auth.users(id) ON DELETE CASCADE,
  name             TEXT    NOT NULL DEFAULT 'My Session',
  symbol           TEXT    NOT NULL DEFAULT 'XAUUSD',
  timeframe        TEXT    NOT NULL DEFAULT 'M1',
  starting_balance NUMERIC DEFAULT 10000,
  current_balance  NUMERIC DEFAULT 10000,
  realized_pnl     NUMERIC DEFAULT 0,
  start_date       TIMESTAMPTZ,
  end_date         TIMESTAMPTZ,
  current_index    INTEGER DEFAULT 0,
  status           TEXT    DEFAULT 'active',
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.backtest_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sessions" ON public.backtest_sessions
  FOR ALL USING (auth.uid() = user_id);

-- 3. backtest_trades (if not exists)
CREATE TABLE IF NOT EXISTS public.backtest_trades (
  id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    UUID    REFERENCES public.backtest_sessions(id) ON DELETE CASCADE,
  user_id       UUID    REFERENCES auth.users(id) ON DELETE CASCADE,
  symbol        TEXT    NOT NULL,
  direction     TEXT    NOT NULL,
  type          TEXT    DEFAULT 'MARKET',
  lots          NUMERIC DEFAULT 0.01,
  entry_price   NUMERIC NOT NULL,
  entry_time    TIMESTAMPTZ NOT NULL,
  exit_price    NUMERIC,
  exit_time     TIMESTAMPTZ,
  stop_loss     NUMERIC,
  take_profit   NUMERIC,
  sl_pips       NUMERIC,
  tp_pips       NUMERIC,
  pnl           NUMERIC,
  pnl_pips      NUMERIC,
  risk_reward   NUMERIC,
  close_reason  TEXT,
  tags          TEXT[],
  notes         TEXT,
  status        TEXT    DEFAULT 'OPEN',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.backtest_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own trades" ON public.backtest_trades
  FOR ALL USING (auth.uid() = user_id);

-- 4. backtest_drawings (if not exists)
CREATE TABLE IF NOT EXISTS public.backtest_drawings (
  id          UUID  PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  UUID  REFERENCES public.backtest_sessions(id) ON DELETE CASCADE,
  user_id     UUID  REFERENCES auth.users(id) ON DELETE CASCADE,
  type        TEXT  NOT NULL,
  data        JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.backtest_drawings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own drawings" ON public.backtest_drawings
  FOR ALL USING (auth.uid() = user_id);

-- Make the Historical data bucket publicly readable
INSERT INTO storage.buckets (id, name, public)
VALUES ('Historical data', 'Historical data', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Allow anyone to read files (needed for browser download)
CREATE POLICY "Public read historical data"
ON storage.objects FOR SELECT
USING (bucket_id = 'Historical data');
