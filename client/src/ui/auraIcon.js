import { AURA_LOOKS, SPARK } from '../game/fx/auraLooks'

/** An aura's icon: its flames standing in its circle, from the same looks as the one round you. */

const OUT = '#1b1b1f'
const f = (v) => v.toFixed(1)
const FEET = 76

/** Flames that fan out from the feet, as one outline: `count` of them, the middle one `tall`. */
function flames(count, tall, wide, soft) {
  const n = count | 1
  const points = []
  for (let i = 0; i < n; i++) {
    const fan = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
    const lean = fan * 0.95
    const long = tall * (1 - 0.45 * Math.abs(fan)) * (i % 2 ? 0.8 : 1)
    const tip = [50 + Math.sin(lean) * long * wide, FEET - Math.cos(lean) * long]
    const next = lean + 0.95 / (n - 1)
    const dip = [50 + Math.sin(next) * long * 0.52 * wide, FEET - Math.cos(next) * long * 0.52]
    points.push([tip, dip])
  }
  let d = `M${f(50 - 26 * wide)} ${FEET + 6}`
  points.forEach(([tip, dip], i) => {
    // Fire bends on its way up, splinters are straight.
    const bend = soft > 0.5 ? 7 : 0
    d += bend ? `Q${f(tip[0] - bend)} ${f(tip[1] + 18)} ${f(tip[0])} ${f(tip[1])}` : `L${f(tip[0])} ${f(tip[1])}`
    if (i < points.length - 1) d += bend ? `Q${f(tip[0] + bend)} ${f(tip[1] + 14)} ${f(dip[0])} ${f(dip[1])}` : `L${f(dip[0])} ${f(dip[1])}`
  })
  return `${d}L${f(50 + 26 * wide)} ${FEET + 6}z`
}

const BITS = [[14, 30], [87, 26], [80, 50], [21, 54]]
const BIT = {
  [SPARK.SQUARE]: ([x, y]) => `M${x - 4} ${y - 4}h8v8h-8z`,
  [SPARK.DIAMOND]: ([x, y]) => `M${x} ${y - 7}l5 7-5 7-5-7z`,
  [SPARK.BUBBLE]: ([x, y]) => `M${x - 5} ${y}a5 5 0 1 0 10 0a5 5 0 1 0-10 0z`,
  [SPARK.BOLT]: ([x, y]) => `M${x + 3} ${y - 10}l-9 12h6l-3 9 9-13h-6z`,
}

export function auraSvg(id) {
  const { line, back, flame, spikes, soft, tall, spark } = AURA_LOOKS[id]
  const outer = flames(spikes, 70 * tall, 0.92, soft)
  const inner = flames(Math.max(3, spikes - 3), 44 * tall, 0.8, soft)
  const ring = (rx, ry, w, dash = '') => `<ellipse cx="50" cy="${FEET}" rx="${rx}" ry="${ry}" fill="none" stroke="${line}" stroke-width="${w}"${dash && ` stroke-dasharray="${dash}"`}/>`
  const bits = spark ? `<path d="${BITS.map(BIT[spark]).join('')}" fill="${flame[1]}" stroke="${OUT}" stroke-width="5" paint-order="stroke" stroke-linejoin="round"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ellipse cx="50" cy="${FEET}" rx="45" ry="19" fill="${back}" stroke="${OUT}" stroke-width="6"/>${ring(42, 17, 2.5)}${ring(36, 13.6, 4, '3 4 6 3')}${ring(29, 10.5, 2.5)}<path d="${outer}" fill="${flame[0]}" stroke="${OUT}" stroke-width="7" paint-order="stroke" stroke-linejoin="round"/><path d="${inner}" fill="${flame[1]}"/><ellipse cx="50" cy="${FEET + 3}" rx="13" ry="5" fill="#ffffff"/>${bits}</svg>`
}
