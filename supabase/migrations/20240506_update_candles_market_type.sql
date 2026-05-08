-- Update candles table to include market_type
ALTER TABLE candles ADD COLUMN IF NOT EXISTS market_type TEXT DEFAULT 'forex';

-- Add index for faster querying
CREATE INDEX IF NOT EXISTS idx_candles_user_market ON candles(user_id, market_type);
