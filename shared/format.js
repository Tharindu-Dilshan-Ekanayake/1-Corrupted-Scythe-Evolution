/**
 * Number and time formatting, matching the game's HUD: 950, 1.24K, 38.6K, 342K, 2.5M.
 * Three digits at most, zeros at the end dropped.
 */

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']

export function formatNumber(value) {
  if (!Number.isFinite(value)) return '∞'
  const negative = value < 0
  let n = Math.abs(value)
  if (n < 1000) {
    const whole = Math.floor(n)
    return `${negative ? '-' : ''}${whole}`
  }
  let unit = 0
  while (n >= 1000 && unit < UNITS.length - 1) {
    n /= 1000
    unit += 1
  }
  // Truncate rather than round so "9.99K" never displays as "10K" before it is.
  // (The hair more is for 4.35, which a computer keeps as 4.3499.)
  const digits = n < 10 ? 2 : n < 100 ? 1 : 0
  const text = String(Math.floor(n * 10 ** digits + 1e-6) / 10 ** digits)
  return `${negative ? '-' : ''}${text}${UNITS[unit]}`
}

/** A whole number in full with thousands separators: 2,014. Short form from a million up. */
export function formatFull(value) {
  const n = Math.max(0, Math.floor(value))
  if (n >= 1e6) return formatNumber(n)
  return n >= 1000 ? `${Math.floor(n / 1000)},${String(n % 1000).padStart(3, '0')}` : String(n)
}

/** Multiplier display: x1, x1.5, x12, x1.2K. */
export function formatMultiplier(value) {
  if (value < 10) return `x${Math.round(value * 100) / 100}`
  return `x${formatNumber(Math.round(value))}`
}

/** 23:59:26 for countdowns of an hour or more, 4:05 below that. */
export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (v) => String(v).padStart(2, '0')
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** Short duration: 5m, 1h 30m, 45s. */
export function formatDuration(ms) {
  const total = Math.max(0, Math.round(ms / 1000))
  if (total < 60) return `${total}s`
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}
