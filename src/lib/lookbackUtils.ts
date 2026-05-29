const TF_MINUTES: Record<string, number> = {
  M1: 1,
  M5: 5,
  M15: 15,
  M30: 30,
  H1: 60,
  H4: 240,
  D1: 1440,
};

/** Scale lookback bar count when switching timeframe (same wall-clock context) */
export function lookbackBarsForTimeframe(baseLookback: number, fromTf: string, toTf: string): number {
  const fromMin = TF_MINUTES[fromTf.toUpperCase()] ?? 1;
  const toMin = TF_MINUTES[toTf.toUpperCase()] ?? 1;
  const scaled = Math.round((baseLookback * fromMin) / toMin);
  return Math.max(50, Math.min(2000, scaled));
}

export function visibleWindowBars(timeframe: string): number {
  const tf = timeframe.toUpperCase();
  if (tf === 'M1') return 2880;
  if (tf === 'M5') return 576;
  if (tf === 'M15') return 192;
  if (tf === 'M30') return 120;
  if (tf === 'H1') return 72;
  if (tf === 'H4') return 48;
  return 40;
}
