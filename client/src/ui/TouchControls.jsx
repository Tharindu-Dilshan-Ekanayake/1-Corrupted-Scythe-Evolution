import { useEffect, useRef } from 'react'

import { swing } from '../game/fight'
import { turnCamera } from '../game/look'
import { runtime } from '../game/runtime'
import { busyScreen, useGame } from '../store/game'
import { COLORS } from './hud/style'
import Icon from './Icon'
import { useTouch } from './useTouch'

/** Joystick travel radius, in CSS pixels. */
const RADIUS = 56

/** The swing button's finger turns you once it has moved this far (CSS pixels): a tap never does. */
const SLOP = 7
/** Radians a pixel: more than on the game itself, a thumb in the corner has less room. */
const AIM_SENSITIVITY = 0.01
/** This near the side of the screen (CSS pixels) you go on turning, as the finger can't: faster the nearer. */
const EDGE = 32
const EDGE_FULL = 12
/** How hard to go on turning with the finger `room` from the side: 0 to 1. */
const push = (room) => Math.max(0, Math.min(1, (EDGE - room) / (EDGE - EDGE_FULL)))
/** How far the scythe on the button goes along with the finger (CSS pixels). */
const FOLLOW = 13

/** The chunky round look of the HUD's buttons, sized in CSS pixels. */
const roundButton = (size, background) => ({
  width: size,
  height: size,
  background,
  border: '4px solid #111',
})

/** Lets go of the stick: standing still, and faint in its corner again (.touch-joy-rest). */
function release(stick, base, knob) {
  stick.id = null
  runtime.input.joyX = 0
  runtime.input.joyY = 0
  if (knob) knob.style.transform = 'translate(0px, 0px)'
  if (!base) return
  base.style.opacity = '0.35'
  base.style.transform = ''
  base.style.left = ''
  base.style.top = ''
}

/**
 * On-screen controls for touch: a floating joystick that appears wherever the left side of
 * the screen is touched, a big scythe to swing (held: again and again; dragged: it turns you
 * meanwhile, so one thumb hits and aims) and a jump button. The
 * special is the HUD's (hud/SpecialButton.jsx). Everything else is walking up to things.
 *
 * The stick takes fingers only, from the window: on a touchscreen laptop the very first touch
 * steers already, and the mouse still turns the camera anywhere on the screen.
 *
 * Writes straight into `runtime.input` and moves the knob through refs, so dragging
 * never re-renders React.
 */
export function TouchControls() {
  const isTouch = useTouch()
  // Out of the way of whatever has the whole screen.
  const hidden = useGame(busyScreen)
  const scythe = useGame((s) => s.profile.scythe)
  const zoneRef = useRef(null)
  const baseRef = useRef(null)
  const knobRef = useRef(null)
  const stick = useRef({ id: null, x: 0, y: 0 })

  useEffect(() => {
    if (hidden) return undefined
    const s = stick.current
    const base = baseRef.current
    const knob = knobRef.current

    const onDown = (e) => {
      if (e.pointerType === 'mouse' || s.id !== null || e.target?.tagName !== 'CANVAS') return
      const rect = zoneRef.current.getBoundingClientRect()
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return
      // The camera, further in, never hears of this finger.
      e.stopPropagation()
      s.id = e.pointerId
      s.x = e.clientX
      s.y = e.clientY
      base.style.opacity = '1'
      base.style.transform = 'none'
      base.style.left = `${e.clientX - rect.left - RADIUS}px`
      base.style.top = `${e.clientY - rect.top - RADIUS}px`
    }

    const onMove = (e) => {
      if (s.id !== e.pointerId) return
      let dx = e.clientX - s.x
      let dy = e.clientY - s.y
      const len = Math.hypot(dx, dy)
      if (len > RADIUS) {
        dx = (dx / len) * RADIUS
        dy = (dy / len) * RADIUS
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`
      // Unit direction times strength, with a small dead zone so a resting thumb
      // doesn't creep.
      const strength = Math.max(0, Math.min(len, RADIUS) / RADIUS - 0.08) / 0.92
      runtime.input.joyX = len > 0 ? (dx / Math.min(len, RADIUS)) * strength : 0
      runtime.input.joyY = len > 0 ? (-dy / Math.min(len, RADIUS)) * strength : 0
    }

    const onUp = (e) => {
      if (s.id === e.pointerId) release(s, base, knob)
    }
    const onBlur = () => release(s, base, knob)

    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('blur', onBlur)
      release(s, base, knob)
      runtime.input.jump = false
    }
  }, [hidden])

  const visibility = hidden || !isTouch ? 'hidden' : 'visible'

  return (
    <>
      <div ref={zoneRef} className="pointer-events-none absolute bottom-0 left-0 z-10 h-[62%] w-[42%]" style={{ visibility }}>
        <div
          ref={baseRef}
          // Resting low in the corner, clear of the menu tiles above it (and, held
          // upright, of the level bar below it): .touch-joy-rest in index.css.
          className="touch-joy-rest pointer-events-none absolute rounded-full border-4 border-white/70 bg-black/25"
          style={{
            width: RADIUS * 2,
            height: RADIUS * 2,
            opacity: 0.35,
          }}
        >
          <div
            ref={knobRef}
            className="absolute rounded-full border-4 border-black/40 bg-white/90 shadow-lg"
            style={{ width: RADIUS, height: RADIUS, left: RADIUS / 2, top: RADIUS / 2 }}
          />
        </div>
      </div>

      <SwingButton scythe={scythe} hidden={hidden || !isTouch} />
      <JumpButton hidden={hidden || !isTouch} />
    </>
  )
}

const BUTTON = 'pp-btn pp-chunky absolute z-20 flex touch-none items-center justify-center rounded-full p-0 text-white'

/**
 * Hit and turn with one thumb: held, you swing again and again; dragged, the camera turns with
 * the finger and you with it. At the side of the screen, where the finger can't go further, you
 * go on turning. The other thumb is free to walk.
 */
function SwingButton({ scythe, hidden }) {
  const button = useRef(null)
  const face = useRef(null)

  useEffect(() => {
    if (hidden) return undefined
    const el = button.current
    const icon = face.current
    const { input } = runtime
    let id = null
    // Where the finger came down, and where it was last.
    let startX = 0
    let startY = 0
    let x = 0
    let y = 0

    const onDown = (e) => {
      e.preventDefault()
      if (id !== null) return
      id = e.pointerId
      // It stays this button's finger wherever it goes.
      el.setPointerCapture(id)
      startX = x = e.clientX
      startY = y = e.clientY
      input.swing = true
      // (At once: a quick tap can be over before the next frame.)
      swing()
    }
    const onMove = (e) => {
      if (e.pointerId !== id) return
      const offX = e.clientX - startX
      const offY = e.clientY - startY
      const far = Math.hypot(offX, offY)
      if (!input.aim) {
        if (far < SLOP) return
        input.aim = true
      } else turnCamera(e.clientX - x, e.clientY - y, AIM_SENSITIVITY)
      x = e.clientX
      y = e.clientY
      input.turn = offX > SLOP ? push(window.innerWidth - x) : offX < -SLOP ? -push(x) : 0
      const k = Math.min(1, FOLLOW / Math.max(far, 1))
      icon.style.transform = `translate(${offX * k}px, ${offY * k}px)`
    }
    const letGo = () => {
      id = null
      input.swing = false
      input.aim = false
      input.turn = 0
      icon.style.transform = ''
    }
    const onUp = (e) => {
      if (e.pointerId === id) letGo()
    }

    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('lostpointercapture', onUp)
    window.addEventListener('blur', letGo)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('lostpointercapture', onUp)
      window.removeEventListener('blur', letGo)
      letGo()
    }
  }, [hidden])

  return (
    <button
      ref={button}
      type="button"
      aria-label="Swing, drag to turn"
      className={`touch-swing ${BUTTON}`}
      style={{ ...roundButton(88, COLORS.purple), visibility: hidden ? 'hidden' : 'visible' }}
    >
      <span ref={face} className="pointer-events-none">
        <Icon name={`scythe:${scythe}`} size={56} />
      </span>
      {/* It can be pulled to either side. */}
      <svg viewBox="0 0 80 80" className="pointer-events-none absolute inset-0" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 33l-6 7 6 7M69 33l6 7-6 7" stroke="#111" strokeWidth="7" />
        <path d="M11 33l-6 7 6 7M69 33l6 7-6 7" stroke="#fff" strokeWidth="3.5" />
      </svg>
    </button>
  )
}

function JumpButton({ hidden }) {
  const set = (value) => () => {
    runtime.input.jump = value
  }
  return (
    <button
      type="button"
      aria-label="Jump"
      className={`touch-jump ${BUTTON}`}
      style={{ ...roundButton(62, COLORS.slate), visibility: hidden ? 'hidden' : 'visible' }}
      onPointerDown={(e) => {
        e.preventDefault()
        runtime.input.jump = true
      }}
      onPointerUp={set(false)}
      onPointerCancel={set(false)}
      onPointerLeave={set(false)}
    >
      <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="3.5">
        <path d="M5 15l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}

export default TouchControls
