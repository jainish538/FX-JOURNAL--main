# Protocol Database Schema & RLS Policies

## Tables

### 1. broker_accounts
Stores connected MetaTrader terminal info.
- `id`: UUID (Primary Key)
- `user_id`: UUID (Foreign Key to auth.users)
- `broker_name`: Text
- `platform`: Text (MT4, MT5)
- `account_number`: Text
- `api_token_hash`: Text (Index, Unique)
- `balance`: Decimal
- `equity`: Decimal
- `status`: Text (active, suspended)

### 2. candles
Standard OHLCV signal data.
- `id`: BigInt (Primary Key)
- `user_id`: UUID (Foreign Key)
- `symbol`: Text
- `timeframe`: Text
- `time`: Timestamptz
- `open`, `high`, `low`, `close`, `volume`: Numeric
- `source`: Text (csv, bridge)
*Unique Constraint:* `user_id, symbol, timeframe, time`

### 3. synced_trades
Technical trade logs from the MT Bridge.
- `ticket`: Text (Primary Key)
- `broker_account_id`: UUID (Foreign Key)
- `user_id`: UUID (Foreign Key)
- `symbol`, `side`, `lots`, `open_price`, `close_price`, `open_time`, `close_time`, `tp`, `sl`, `pnl`, `swap`, `commission`, `comment`, `status`

---

## Recommended RLS Policies (Supabase SQL)

```sql
-- broker_accounts
ALTER TABLE broker_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can only view their own accounts" ON broker_accounts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can only insert their own accounts" ON broker_accounts FOR INSERT WITH CHECK (auth.uid() = user_id);

-- candles
ALTER TABLE candles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can only see their own candles" ON candles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can only manage their own candles" ON candles FOR ALL USING (auth.uid() = user_id);

-- synced_trades
ALTER TABLE synced_trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can only see their own synced trades" ON synced_trades FOR SELECT USING (auth.uid() = user_id);
```
