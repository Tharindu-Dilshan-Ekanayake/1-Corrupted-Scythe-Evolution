import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three'

import { STAGES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { padWins } from '@shared/logic'
import { ARENA, inArena, PAD, padZ, STAGE, stageAt, stageStart, wallZ } from '@shared/world'

import { useGame } from '../../store/game'
import { getQuality, useQuality } from '../../store/quality'
import { asToyInstance, BlockSet, createBoxInstances, disposeBlocks, PropBuilder } from '../blocks'
import { linkPrograms } from '../linkPrograms'
import { sharedMaterials, STYLE } from '../materials'
import { Foes } from '../actors/Foes'
import { Kraken } from '../actors/Kraken'
import { Reaper } from '../actors/Reaper'
import { runtime } from '../runtime'
import { PALETTE } from '../sceneStyle'
import { glyphsReady, ICONS } from '../text/glyphs'
import { TextBuilder } from '../text/TextBuilder'
import { WIDE_DISC } from './shapes'
import { themeOf } from './themes'

const { SMOOTH, GLOW, STUDS, CHECKER, LAWN } = STYLE
const HALL = STAGES.length
/** How often it looks where you are (ms). */
const LOOK_MS = 250

/** Puts boxes, round things and words on screen, and clears them away with the piece they're of. */
function Piece({ build }) {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const meshes = useMemo(() => {
    const set = new BlockSet()
    const round = new PropBuilder()
    const text = new TextBuilder()
    build(set, round, text)
    const { toy } = sharedMaterials()
    const props = round.build()
    return { solid: [...set.buildAll(), ...(props ? [asToyInstance(props, toy)] : [])], words: text.build() }
  }, [build])
  useEffect(
    () => () => {
      meshes.solid.forEach(disposeBlocks)
      for (const mesh of meshes.words) mesh.geometry.dispose()
    },
    [meshes],
  )
  return (
    <>
      {meshes.solid.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} castShadow={shadows} receiveShadow={shadows} />
      ))}
      {meshes.words.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}

/** Stage `i` (0-based; the last is the hall): its place, its name in the air, and the pads for the one before. */
function buildStage(i, set, round, text) {
  const z = stageStart(i)
  const long = i === HALL ? STAGE.hall : STAGE.length
  const theme = themeOf(i)
  theme.build(set, round, z, long, i)
  theme.dress(set, round, z, i)
  if (i < HALL) {
    text.billboard({
      at: [0, 15.2, z - 13],
      // (Not the one after the next: it would stand right over what the wall says.)
      fade: 75,
      lines: [
        { text: `Stage ${i + 1}`, size: 3.4 },
        { text: `RECOMMENDED CORRUPTION ${formatNumber(STAGES[i].rec)}`, size: 1.25, fill: '#7df0ff' },
      ],
    })
  } else text.billboard({ at: [0, 15.2, z - 12], fade: 55, lines: [{ text: 'YOU MADE IT!', size: 3.2, fill: '#ffe45c' }, { text: 'ALL 18 STAGES CLEARED', size: 1.25, fill: '#ff9af0' }] })
  if (!i) return
  const at = padZ(i - 1)
  for (const [s, color, dark] of [[1, '#ffe81f', '#2a2274'], [-1, '#9a3cff', '#241a5c']]) {
    set.addOn(s * PAD.x, 0, at, PAD.w + 0.9, 0.1, PAD.d + 0.9, dark, SMOOTH)
    set.addOn(s * PAD.x, 0.1, at, PAD.w, 0.14, PAD.d, color, GLOW)
    for (const a of [-1, 1]) for (const b of [-1, 1]) set.addOn(s * PAD.x + (a * PAD.w) / 2, 0.1, at + (b * PAD.d) / 2, 0.6, 0.5, 0.6, s > 0 ? '#ffffff' : '#ff9af0', GLOW)
  }
}

/**
 * What the pads of stage `i` pay you. Nearer the middle than the pads: the menu and the offers are
 * over the sides, most of all on a phone held `upright`.
 */
function buildPadSigns(i, text, upright) {
  const x = upright ? 3.7 : PAD.x - 1.6
  const size = upright ? 0.76 : 1
  const { profile } = useGame.getState()
  const now = Date.now()
  for (const s of [1, -1]) {
    const triple = s < 0
    text.billboard({
      at: [s * x, upright ? 2 : 3.1, padZ(i)],
      fade: 44,
      lines: [
        { text: triple ? 'Return x3' : 'Return', size, fill: triple ? '#e4b4ff' : '#ffffff' },
        { text: `${ICONS.trophy}+${formatNumber(padWins(profile, i, now, triple))} WINS`, size: 1.15 * size, fill: '#ffd62e' },
      ],
    })
  }
}

/** The arena of the room's boss: a lawn in a round wall, a purple ring in the middle. */
function buildArena(set, round) {
  const { x, z, r } = ARENA
  round.add(WIDE_DISC, { position: [x, -0.5, z], scale: [r + 3, 1, r + 3], color: PALETTE.lawn, style: LAWN })
  round.add(WIDE_DISC, { position: [x, 0, z], scale: [13, 0.1, 13], color: PALETTE.pink, style: GLOW })
  round.add(WIDE_DISC, { position: [x, 0, z], scale: [12, 0.18, 12], color: '#5a2ad8', style: GLOW })
  round.add(WIDE_DISC, { position: [x, 0, z], scale: [11.2, 0.26, 11.2], color: '#a89ce0', style: STUDS })
  const n = 28
  const w = ((r + 1.6) * Math.PI * 2) / n + 0.35
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2
    const at = (out, y, h, d, color, style) => set.addOn(x + Math.sin(a) * out, y, z + Math.cos(a) * out, w, h, d, color, style, a)
    at(r + 1.6, 0, 5, 2, PALETTE.brick, CHECKER)
    at(r + 1.5, 5, 1, 2, '#ffffff', SMOOTH)
    at(r + 1.45, 6, 1, 2, PALETTE.pink, GLOW)
    at(r + 1.6, 7, 3.4, 2, i % 2 ? '#a84c32' : PALETTE.brick, STUDS)
    at(r + 1.6, 10.4, 0.9, 2.5, PALETTE.lip, STUDS)
    if (i % 4 === 0) {
      set.addOn(x + Math.sin(a) * (r + 1.6), 11.3, z + Math.cos(a) * (r + 1.6), 0.6, 4, 0.6, PALETTE.dark, SMOOTH)
      set.addOn(x + Math.sin(a) * (r + 1.6), 15.3, z + Math.cos(a) * (r + 1.6), 1.8, 1.8, 1.8, '#ff9af0', GLOW)
    }
  }
}

const WALLS = 4
const MAGENTA = new Color('#c81f96')
const HIGH = 13
const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()

function placeWalls(mesh, from, to, clear) {
  let n = 0
  for (let i = from; i <= to && i < HALL && n < WALLS; i += 1) {
    mesh.setMatrixAt(n, _m.compose(_p.set(0, HIGH / 2, wallZ(i)), _q.identity(), _s.set(STAGE.half * 2, HIGH, 0.7)))
    if (!clear) mesh.setColorAt(n, MAGENTA)
    n += 1
  }
  mesh.count = n
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/** The magenta walls still in the way, see-through where the graphics allow it. */
function Walls({ from, to }) {
  const clear = useQuality((s) => s.settings.clearWalls)
  const mesh = useMemo(() => {
    let made
    if (clear) {
      const box = createBoxInstances(1, sharedMaterials().toy)
      made = new InstancedMesh(box.geometry, new MeshBasicMaterial({ color: '#d81fa0', transparent: true, opacity: 0.62, depthWrite: false }), WALLS)
      box.dispose()
      made.renderOrder = 2
    } else made = createBoxInstances(WALLS, sharedMaterials().toy, STUDS)
    made.instanceMatrix.setUsage(DynamicDrawUsage)
    made.frustumCulled = false
    return made
  }, [clear])
  useEffect(
    () => () => {
      disposeBlocks(mesh)
      if (clear) mesh.material.dispose()
    },
    [mesh, clear],
  )
  useEffect(() => placeWalls(mesh, from, to, clear), [mesh, from, to, clear])
  return <primitive object={mesh} />
}

/** What the wall in front of you says. */
function buildWallSign(open, left, text) {
  const z = wallZ(open) + 0.42
  text.flat({
    at: [0, 7.4, z],
    lines: [
      { text: `${ICONS.lock} ${open + 1 < HALL ? `STAGE ${open + 2}` : 'THE LAST WALL'}`, size: 2.6 },
      { text: 'CLEAR THE WAVE TO PASS', size: 1.2, fill: '#ffd0f4' },
      ...(left > 0 ? [{ text: `${left} LEFT`, size: 1.9, fill: '#ffe45c' }] : []),
    ],
  })
}

/**
 * The stages and the arena, built around you: the one you're in, the one behind and as many
 * ahead as the graphics level draws, one at a time in idle moments; whatever is further off is
 * thrown away again.
 */
export function Stages() {
  const ahead = useQuality((s) => s.settings.stagesAhead)
  const open = useGame((s) => s.fight.open)
  const left = useGame((s) => s.fight.left)
  // What a pad says changes with these, not with every swing.
  const pay = useGame((s) => `${s.profile.passes.winsX2} ${s.profile.boosts.wins} ${s.profile.gear.join()} ${s.knobs.winsMultiplier}`)
  const fighting = useGame((s) => Boolean(s.boss?.up) || s.zone.arena)
  const kraken = useGame((s) => s.boss?.kind === 'kraken')
  const [here, setHere] = useState(-1)
  const [built, setBuilt] = useState([])
  const [lettered, setLettered] = useState(false)
  const gl = useThree((s) => s.gl)

  useEffect(() => {
    let cancelled = false
    glyphsReady().then(() => !cancelled && setLettered(true))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const id = setInterval(() => {
      const { x, z } = runtime.player.position
      // Half a stage early, so that the next is there before you see it's missing.
      if (!inArena(x)) setHere(Math.min(HALL, stageAt(z - (getQuality().stagesAhead > 1 ? 0 : 16))))
    }, LOOK_MS)
    return () => clearInterval(id)
  }, [])

  // The pieces wanted, nearest first; one more every idle moment.
  useEffect(() => {
    const wanted = []
    for (let i = Math.max(0, here - 1); i <= Math.min(HALL, Math.max(0, here) + ahead); i += 1) wanted.push(i)
    wanted.sort((a, b) => Math.abs(a - here) - Math.abs(b - here))
    let cancelled = false
    const step = () => {
      if (cancelled) return
      setBuilt((old) => {
        const next = wanted.find((i) => !old.includes(i))
        const kept = old.filter((i) => wanted.includes(i))
        if (next === undefined) return kept.length === old.length ? old : kept
        return [...kept, next]
      })
    }
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 30))
    for (let k = 0; k <= wanted.length; k += 1) idle(step, { timeout: 300 + k * 200 })
    return () => {
      cancelled = true
    }
  }, [here, ahead])

  // A see-through wall is a shader of its own: made ready before it's first drawn.
  useEffect(() => linkPrograms(gl), [gl])

  if (!lettered) return <Foes />
  return (
    <>
      <Foes />
      {built.map((i) => (
        <Stage key={i} i={i} pay={pay} />
      ))}
      <Walls from={open} to={Math.max(open, here + ahead)} />
      {open < HALL && here >= open - 1 - ahead && <Sign open={open} left={left} />}
      {fighting && <Piece build={buildArena} />}
      {fighting && (kraken ? <Kraken /> : <Reaper />)}
    </>
  )
}

function Stage({ i, pay }) {
  const ref = useRef(null)
  const place = useMemo(() => (set, round, text) => buildStage(i, set, round, text), [i])
  // (`pay` in it so that the signs are written again when it changes.)
  const upright = useThree((s) => s.size.width < s.size.height)
  const signs = useMemo(() => pay && ((_set, _round, text) => i && buildPadSigns(i - 1, text, upright)), [i, pay, upright])
  useFrame(({ camera }) => {
    // Not from the arena, half a kilometre off.
    if (ref.current) ref.current.visible = !inArena(camera.position.x)
  })
  return (
    <group ref={ref}>
      <Piece build={place} />
      {i > 0 && <Words build={signs} />}
    </group>
  )
}

function Words({ build }) {
  const meshes = useMemo(() => {
    const text = new TextBuilder()
    build(null, null, text)
    return text.build()
  }, [build])
  useEffect(
    () => () => {
      for (const mesh of meshes) mesh.geometry.dispose()
    },
    [meshes],
  )
  return meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)
}

function Sign({ open, left }) {
  const build = useMemo(() => (_set, _round, text) => buildWallSign(open, left, text), [open, left])
  return <Words build={build} />
}

export default Stages
