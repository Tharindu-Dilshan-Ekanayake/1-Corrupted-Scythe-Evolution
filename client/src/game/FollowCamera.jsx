import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'

import { ARCH, ARENA, GATE, inArena, LOBBY, PORTAL, STAGE } from '@shared/world'

import { getBloxityState } from '../bloxity/store'
import { filmShot } from './film'
import { placeLocalBubble } from './remote/nameplates'
import { runtime } from './runtime'

const MIN_DISTANCE = 5
const MAX_DISTANCE = 30

// Pitch limits, in radians: never from under the floor.
const MIN_PITCH = -0.1
const MAX_PITCH = 1.25

const DRAG_SENSITIVITY = 0.005
const TOUCH_SENSITIVITY = 0.007
const ZOOM_SENSITIVITY = 0.012

// Higher = snappier. Framerate-independent via the exp() smoothing below.
const LOOK_SMOOTHING = 11
/** How fast it swings round behind you as you walk. */
const TURN = 0.9
/** Turning by itself waits this long after you last turned it (ms). */
const HANDS_OFF_MS = 1800

const _target = new Vector3()
const _want = new Vector3()

/** The short way round from angle `a` to `b`. */
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/**
 * Third-person orbit camera around the player.
 *
 * Mouse: drag with the right button orbits (the left one swings your scythe, and turns the
 * camera too once it's dragged), wheel zooms. Touch: one-finger drag orbits (the joystick owns
 * the left side of the screen as a separate element), pinch zooms.
 *
 * It swings round behind you as you walk, stays out of the walls, and shakes on a hard hit.
 * Drag speed is scaled by the player's Bloxity camera_sensitivity setting. Also places your
 * own chat bubble each frame, once the camera has moved.
 */
/** As far south, and to either side, as the camera goes. */
const BACK = PORTAL.z + ARCH - 2.4
const SIDE_E = LOBBY.maxX - 1.5
const SIDE_W = LOBBY.minX + 1.5

/** Keeps `at` where nothing hides you: inside the lobby, a stage, or the arena. */
function keepIn(at, p) {
  at.y = Math.max(p.y + 0.6, at.y)
  if (inArena(p.x)) {
    const dx = at.x - ARENA.x
    const dz = at.z - ARENA.z
    const far = Math.hypot(dx, dz)
    const most = ARENA.r - 0.6
    if (far > most) {
      at.x = ARENA.x + (dx / far) * most
      at.z = ARENA.z + (dz / far) * most
    }
    return
  }
  at.z = Math.min(BACK, at.z)
  const half = p.z < LOBBY.minZ ? (p.z > STAGE.z0 - 2 ? GATE.half - 0.8 : STAGE.half - 0.8) : 0
  if (half) at.x = Math.max(-half, Math.min(half, at.x))
  else at.x = Math.max(SIDE_W, Math.min(SIDE_E, at.x))
}

export function FollowCamera() {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const lookAt = useRef(new Vector3())
  const initialised = useRef(false)

  useEffect(() => {
    const el = gl.domElement
    if (!el) return undefined

    /** pointerId -> last { x, y } */
    const pointers = new Map()
    let pinchDistance = 0

    const orbit = runtime.camera

    const onPointerDown = (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      el.setPointerCapture?.(e.pointerId)
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()]
        pinchDistance = Math.hypot(a.x - b.x, a.y - b.y)
      }
    }

    const onPointerMove = (e) => {
      const last = pointers.get(e.pointerId)
      if (!last) return

      if (pointers.size >= 2) {
        last.x = e.clientX
        last.y = e.clientY
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        orbit.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, orbit.distance - (d - pinchDistance) * 0.04))
        pinchDistance = d
        return
      }

      const dx = e.clientX - last.x
      const dy = e.clientY - last.y
      last.x = e.clientX
      last.y = e.clientY
      const sensitivity =
        (e.pointerType === 'touch' ? TOUCH_SENSITIVITY : DRAG_SENSITIVITY) * getBloxityState().cameraSensitivity
      orbit.yaw -= dx * sensitivity
      orbit.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, orbit.pitch + dy * sensitivity))
      orbit.touchedAt = performance.now()
    }

    const endDrag = (e) => {
      pointers.delete(e.pointerId)
      el.releasePointerCapture?.(e.pointerId)
    }

    const onWheel = (e) => {
      // Without this the page scrolls behind the canvas.
      e.preventDefault()
      orbit.distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, orbit.distance + e.deltaY * ZOOM_SENSITIVITY))
    }

    // Right-dragging otherwise opens the browser context menu mid-orbit.
    const onContextMenu = (e) => e.preventDefault()

    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerup', endDrag)
    el.addEventListener('pointercancel', endDrag)
    el.addEventListener('contextmenu', onContextMenu)
    // passive:false is required for preventDefault() on wheel to take effect.
    el.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', endDrag)
      el.removeEventListener('pointercancel', endDrag)
      el.removeEventListener('contextmenu', onContextMenu)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    const orbit = runtime.camera
    const { avatar, player } = runtime
    if (filmShot(_want, _target)) {
      camera.position.copy(_want)
      camera.lookAt(_target)
      camera.updateMatrixWorld()
      return
    }
    const { position: p } = player

    if (performance.now() - orbit.touchedAt > HANDS_OFF_MS && player.speed > 2) {
      const off = turnTo(orbit.yaw, avatar.yaw + Math.PI)
      // (Not when you walk towards the camera: it would never stop turning.)
      if (Math.abs(off) < 2.2) orbit.yaw += off * (1 - Math.exp(-TURN * delta))
    }

    // Further back in front of the room's boss: there's a lot of it.
    const far = inArena(p.x) ? 9 : 0
    const cos = Math.cos(orbit.pitch)
    _target.set(p.x, p.y + 2.2 + far * 0.72, p.z)
    const d = orbit.distance + far
    _want.set(_target.x + Math.sin(orbit.yaw) * cos * d, _target.y + Math.sin(orbit.pitch) * d, _target.z + Math.cos(orbit.yaw) * cos * d)
    keepIn(_want, p)

    if (orbit.snap || !initialised.current) {
      orbit.snap = false
      initialised.current = true
      lookAt.current.copy(_target)
      camera.position.copy(_want)
    } else {
      const k = 1 - Math.exp(-LOOK_SMOOTHING * delta)
      lookAt.current.lerp(_target, k)
      camera.position.lerp(_want, k)
    }
    camera.lookAt(lookAt.current)
    if (orbit.shake > 0.01) {
      const t = state.clock.elapsedTime
      camera.rotateZ(Math.sin(t * 61) * orbit.shake * 0.022)
      camera.rotateX(Math.sin(t * 47) * orbit.shake * 0.018)
      orbit.shake *= Math.exp(-6 * delta)
    }
    camera.updateMatrixWorld()
    placeLocalBubble(camera, state.size.width, state.size.height)
  })

  return null
}

export default FollowCamera
