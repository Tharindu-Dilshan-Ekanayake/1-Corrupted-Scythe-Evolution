import { Vector3 } from 'three'

/**
 * Floating "+12" text: a fixed pool of DOM elements, positioned by projecting a world point
 * each frame. When the pool is full the oldest popup is recycled, so fast swinging can never
 * pile up elements.
 */

export const POPUP_POOL_SIZE = 12
const LIFE_MS = 850

/** @type {Array<{ el: HTMLElement, texts: HTMLElement[], active: boolean, born: number, life: number, pos: Vector3, scale: number }>} */
const pool = []
const _v = new Vector3()

/** Called by PopupLayer once its elements exist. */
export function registerPopupElements(elements) {
  pool.length = 0
  for (const el of elements) {
    if (!el) continue
    pool.push({
      el,
      texts: [...el.querySelectorAll('[data-popup-text]')],
      // What the DOM currently shows, so spawning only writes what changed.
      text: null,
      color: null,
      active: false,
      born: 0,
      life: LIFE_MS,
      rise: 1.5,
      pos: new Vector3(),
      scale: 1,
      hit: false,
    })
  }
}

/**
 * @param {string} text
 * @param {{ x: number, y: number, z: number }} position world point to rise from
 * @param {{ scale?: number, color?: string, life?: number, rise?: number, hit?: boolean }} [style] `hit`: see hushHits
 */
export function spawnPopup(text, position, { scale = 1, color = '#ffffff', life = LIFE_MS, rise = 1.5, hit = false } = {}) {
  if (pool.length === 0) return
  let slot = null
  for (const p of pool) {
    if (!p.active) {
      slot = p
      break
    }
    if (!slot || p.born < slot.born) slot = p
  }
  slot.active = true
  slot.born = performance.now()
  slot.life = life
  slot.scale = scale
  slot.rise = rise
  slot.hit = hit
  slot.pos.set(position.x, position.y, position.z)
  if (slot.text !== text) {
    slot.text = text
    for (const t of slot.texts) t.textContent = text
  }
  if (slot.color !== color) {
    slot.color = color
    slot.texts[1].style.color = color
  }
  // Hidden until the next frame places it, so it never shows at the corner first.
  slot.el.style.opacity = '0'
  slot.el.style.display = 'block'
}

/** The numbers over those you've hit go at once: something bigger is said in their place. */
export function hushHits() {
  const now = performance.now()
  // (On from where they fade.)
  for (const p of pool) if (p.active && p.hit) p.born = Math.min(p.born, now - p.life * 0.75)
}

/** Positions every live popup. Runs inside the frame loop; touches only DOM styles. */
export function updatePopups(camera, width, height) {
  const now = performance.now()
  for (const p of pool) {
    if (!p.active) continue
    const t = (now - p.born) / p.life
    if (t >= 1) {
      p.active = false
      p.el.style.display = 'none'
      continue
    }
    // Pop in, hold, fade out.
    const pop = t < 0.12 ? 0.6 + (t / 0.12) * 0.65 : t < 0.25 ? 1.25 - ((t - 0.12) / 0.13) * 0.25 : 1
    const fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1
    _v.copy(p.pos)
    _v.y += t * p.rise
    _v.project(camera)
    if (_v.z > 1) {
      p.el.style.opacity = '0'
      continue
    }
    const x = (_v.x * 0.5 + 0.5) * width
    const y = (-_v.y * 0.5 + 0.5) * height
    p.el.style.opacity = String(fade)
    p.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${pop * p.scale})`
  }
}
