-- Fix duplicate trades and bad profit data

-- 1. Prevent duplicate trades with same session + entry_time + side
CREATE UNIQUE INDEX IF NOT EXISTS idx_session_trades_unique
ON session_trades (session_id, entry_time, side, entry_price)
WHERE status = 'open';

-- 2. Fix existing bad data in DB
-- Gold (XAUUSD) should use contract size 100
-- Forex pairs should use contract size 100,000
UPDATE session_trades
SET profit = CASE
  WHEN (symbol ILIKE '%XAU%' OR symbol ILIKE '%GOLD%') THEN
    CASE 
      WHEN side = 'buy'  THEN (exit_price - entry_price) * quantity * 100
      WHEN side = 'sell' THEN (entry_price - exit_price) * quantity * 100
    END
  WHEN (symbol ILIKE '%XAG%' OR symbol ILIKE '%SILVER%') THEN
    CASE 
      WHEN side = 'buy'  THEN (exit_price - entry_price) * quantity * 5000
      WHEN side = 'sell' THEN (entry_price - exit_price) * quantity * 5000
    END
  ELSE
    CASE 
      WHEN side = 'buy'  THEN (exit_price - entry_price) * quantity * 100000
      WHEN side = 'sell' THEN (entry_price - exit_price) * quantity * 100000
    END
END
WHERE status = 'closed'
  AND exit_price IS NOT NULL
  AND ABS(profit) > ABS((exit_price - entry_price) * quantity * 100000) * 1.5; -- Only fix if it's way off

-- 3. Cleanup duplicates (keep only one)
DELETE FROM session_trades a
USING session_trades b
WHERE a.id > b.id
  AND a.session_id = b.session_id
  AND a.entry_time = b.entry_time
  AND a.side = b.side
  AND a.entry_price = b.entry_price;
