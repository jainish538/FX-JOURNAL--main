# Protocol MetaTrader Bridge Documentation

The Protocol MetaTrader Bridge allows your MT4 or MT5 terminal to synchronize execution data, account balances, and historical candle data directly with your dashboard.

## Authentication
All requests must include the following header:
`x-api-token: YOUR_RAW_TOKEN`

The server stores only a SHA-256 hash of this token.

## Base URL
`https://[YOUR_APP_URL]/api/mt-bridge`

---

## Endpoints

### 1. Update Account Snapshot
`POST /snapshot`

**Payload:**
```json
{
  "balance": 10540.50,
  "equity": 10420.20,
  "margin": 200.00,
  "free_margin": 10220.20
}
```

### 2. Synchronize Trades
`POST /sync-trades`

Syncs both open and closed trades. The server uses a `ticket` based upsert logic.

**Payload:**
```json
{
  "trades": [
    {
      "ticket": "12345678",
      "symbol": "XAUUSD",
      "side": "buy",
      "lots": 0.10,
      "open_price": 2030.50,
      "close_price": 2045.20,
      "open_time": "2024-01-01T10:00:00Z",
      "close_time": "2024-01-01T12:00:00Z",
      "tp": 2050.00,
      "sl": 2020.00,
      "pnl": 147.00,
      "swap": -0.50,
      "commission": -2.00,
      "comment": "EA_Entry_v1"
    }
  ]
}
```

### 3. Historical/Real-time Candles
`POST /candles`

Push historical data for backtesting or real-time data for tracking.

**Payload:**
```json
{
  "symbol": "XAUUSD",
  "timeframe": "M15",
  "candles": [
    {
      "time": "2024-01-01T10:00:00Z",
      "open": 2030.00,
      "high": 2035.00,
      "low": 2029.00,
      "close": 2032.00,
      "volume": 450
    }
  ]
}
```

---

## MT4/MT5 Integration Sample (MQL5)

```cpp
// Simplified WebRequest example
string headers = "x-api-token: PROTOCOL_abc123...\r\nContent-Type: application/json";
char data[];
char result[];
string result_headers;
int res = WebRequest("POST", "https://your-app.ais.run/api/mt-bridge/snapshot", headers, 5000, data, result, result_headers);
```
