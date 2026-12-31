import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'

import { ARCH, ARENA, GATE, inArena, isAway, islandAt, LOBBY, PORTAL, STAGE } from '@shared/world'

import { filmShot } from './film'
import { keepTurning, turnCamera } from './look'
import { placeLocalBubble } from './remote/nameplates'
import { runtime } from './runtime'

const MIN_DISTANCE = 5
const MAX_DISTANCE = 30

const DRAG_SENSITIVITY = 0.005
const TOUCH_SENSITIVITY = 0.007
const ZOOM_SENSITIVITY = 0.012

// Higher = snappier. Framerate-independent via the exp() smoothing below.
const LOOK_SMOOTHING = 11
/** How fast it swings round behind you as you walk. */
const TURN = 0.9
/** Turning by itself waits this long after you last turned it (ms). */
const HANDS_OFF_MS = 1800
/** In the arena it keeps the boss in view instead, sooner and faster (the closer you are, the less there is to turn), and looks no steeper than this: less so the further off you are, or its head would be behind its health bar. */
const BOSS_HANDS_OFF_MS = 700
const BOSS_TURN = 3
const MOST_PITCH = 0.42
const LEAST_PITCH = 0.25

const _target = new Vector3()
const _want = new Vector3()

/** The short way round from angle `a` to `b`. */
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/**
 * Third-person orbit camera around the player.
 *
 * Mouse: drag with the right button orbits (the left one swings your scythe, and turns the
 * camera too once it's dragged), wheel zooms. Touch: one-finger drag orbits (the joystick owns
 * the left side of the screen as a separate element), so does the swing button's finger
 * (ui/TouchControls.jsx), pinch zooms.
 *
 * It swings round behind you as you walk, stays out of the walls, and shakes on a hard hit.
 * Drag speed is scaled by the player's Bloxity camera_sensitivity setting. Also places your
 * own chat bubble each frame, once the camera has moved.
 */
/** As far south, and to either side, as the camera goes. */
const BACK = PORTAL.z + ARCH - 2.4
const SIDE_E = LOBBY.maxX - 1.5
const SIDE_W = LOBBY.minX + 1.5

/** Keeps `at` where nothing hides you: inside the lobby, a stage, or the island you're on. */
function keepIn(at, p) {
  at.y = Math.max(p.y + 0.6, at.y)
  if (isAway(p.x)) {
    const island = islandAt(p.x)
    const dx = at.x - island.x
    const dz = at.z - island.z
    const far = Math.hypot(dx, dz)
    // (The walls of the places for friends stand further back.)
    const most = island.r + (inArena(p.x) ? -0.6 : 0.7)
    if (far > most) {
      at.x = island.x + (dx / far) * most
      at.z = island.z + (dz / far) * most
    }
    return
  }
  at.z = Math.min(BACK, at.z)
  const half = p.z < LOBBY.minZ ? (p.z > STAGE.z0 - 2 ? GATE.half - 0.8 : STAGE.half - 0.8) : 0
  if (half) at.x = Math.max(-half, Math.min(half, at.x))
  else at.x = Math.max(SIDE_W, Math.min(SIDE_E, at.x))
}

/** Works out where the camera wants to be for somebody at `p` (`_want`), and what it looks at (`_target`). */
function aimAt(p) {
  const orbit = runtime.camera
  // Further back in front of the room's boss, and never steeply down: all of it in view, and you clear of the level bar.
  const arena = inArena(p.x)
  const far = arena ? 8 : 0
  let { pitch } = orbit
  if (arena) {
    const off = Math.min(1, Math.max(0, (Math.hypot(p.x - ARENA.x, p.z - ARENA.z) - 6) / 7))
    pitch = Math.min(MOST_PITCH + (LEAST_PITCH - MOST_PITCH) * off, pitch)
  }
  const cos = Math.cos(pitch)
  _target.set(p.x, p.y + 2.2 + (arena ? 2.6 : 0), p.z)
  const d = orbit.distance + far
  _want.set(_target.x + Math.sin(orbit.yaw) * cos * d, _target.y + Math.sin(pitch) * d, _target.z + Math.cos(orbit.yaw) * cos * d)
  keepIn(_want, p)
}

/**
 * First thing in a frame after you were put somewhere else: the camera is there already when the sky, the lobby
 * and the stages work out what it sees. Without it that frame would show an empty sky.
 */
export function CameraJump() {
  const camera = useThree((s) => s.camera)
  useFrame(() => {
    if (!runtime.camera.snap) return
    aimAt(runtime.player.position)
    camera.position.copy(_want)
    camera.lookAt(_target)
    camera.updateMatrixWorld()
  })
  return null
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
      turnCamera(dx, dy, e.pointerType === 'touch' ? TOUCH_SENSITIVITY : DRAG_SENSITIVITY)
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
      orbit.snap = false
      camera.position.copy(_want)
      camera.lookAt(_target)
      camera.updateMatrixWorld()
      return
    }
    const { position: p } = player

    keepTurning(delta)
    const idle = performance.now() - orbit.touchedAt
    if (runtime.boss.up && inArena(p.x)) {
      const far = Math.hypot(p.x - ARENA.x, p.z - ARENA.z)
      if (idle > BOSS_HANDS_OFF_MS && far > 3) orbit.yaw += turnTo(orbit.yaw, Math.atan2(p.x - ARENA.x, p.z - ARENA.z)) * (1 - Math.exp(-BOSS_TURN * Math.min(1, far / 10) * delta))
    } else if (idle > HANDS_OFF_MS && player.speed > 2) {
      const off = turnTo(orbit.yaw, avatar.yaw + Math.PI)
      // (Not when you walk towards the camera: it would never stop turning.)
      if (Math.abs(off) < 2.2) orbit.yaw += off * (1 - Math.exp(-TURN * delta))
    }

    aimAt(p)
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
