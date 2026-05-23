/** Pip-based default TP/SL and chart box width for position drawing tools */

export function pipSize(symbol: string): number {
  const s = String(symbol || '').toUpperCase();
  if (s.includes('XAU') || s.includes('GOLD')) return 0.1;
  if (s.includes('XAG') || s.includes('SILVER')) return 0.01;
  if (s.includes('JPY')) return 0.01;
  if (s.includes('BTC')) return 1;
  if (s.includes('ETH')) return 0.1;
  return 0.0001;
}

export function getDefaultPositionLevels(
  entryPrice: number,
  symbol: string,
  isLong: boolean
): { tpPrice: number; slPrice: number } {
  const pip = pipSize(symbol);
  const tpPips = symbol.toUpperCase().includes('XAU') ? 40 : symbol.toUpperCase().includes('BTC') ? 200 : 25;
  const slPips = symbol.toUpperCase().includes('XAU') ? 20 : symbol.toUpperCase().includes('BTC') ? 100 : 12;
  const tpDist = tpPips * pip;
  const slDist = slPips * pip;

  if (isLong) {
    return {
      tpPrice: parseFloat((entryPrice + tpDist).toFixed(5)),
      slPrice: parseFloat((entryPrice - slDist).toFixed(5)),
    };
  }
  return {
    tpPrice: parseFloat((entryPrice - tpDist).toFixed(5)),
    slPrice: parseFloat((entryPrice + slDist).toFixed(5)),
  };
}

export function getPositionBoxWidth(
  chart: { timeScale: () => { options: () => { barSpacing?: number } } } | null,
  containerWidth: number,
  barsWide = 10
): number {
  const spacing = chart?.timeScale?.()?.options?.()?.barSpacing ?? 6;
  const fromBars = Math.round(spacing * barsWide);
  const maxW = Math.max(160, containerWidth * 0.18);
  return Math.min(maxW, Math.max(56, fromBars));
}
