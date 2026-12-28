/**
 * A setting where some values need Azqm Pro (the figure on Progress, the view on Today). Same rule as the Pro themes:
 * without Pro a value can be tried until the screen is left, and a saved Pro value comes back together with Pro.
 */
export function effectiveChoice<T>(saved: T, free: T, proOnly: readonly T[], isPro: boolean, trying: T | null): T {
  if (trying != null) return trying;
  return proOnly.includes(saved) && !isPro ? free : saved;
}

/** A saved value that may be missing (an older version) or unknown (a damaged backup). */
export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}
