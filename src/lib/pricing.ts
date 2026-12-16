/**
 * The one place a nightly rate is computed.
 *
 * The seasonal multiplier lives in site content and defaults to 1, and the same expression
 * was written out in five components. It is one line, but it is the number a guest is
 * charged, so it should exist once.
 */
export function nightlyPriceUsd(basePriceUsd: number, seasonalMultiplier?: number | null): number {
  const multiplier = seasonalMultiplier && seasonalMultiplier > 0 ? seasonalMultiplier : 1;
  return basePriceUsd * multiplier;
}
