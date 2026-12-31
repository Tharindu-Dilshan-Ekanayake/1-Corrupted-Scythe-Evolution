import { useProgress } from '@react-three/drei'
import { useEffect, useState } from 'react'

import { playUnsaved } from '../net/connection'
import { useGame } from '../store/game'
import Icon from './Icon'
import StrokeText from './StrokeText'
import { ChunkyButton } from './hud/parts'
import { COLORS } from './hud/style'
import { useTouch } from './useTouch'

/** The one about keys, and what fingers read instead. */
const KEYS_TIP = 'Press E to whirl: it hits everybody round you.'
const TOUCH_TIP = 'Hold the scythe button and drag it: hit and turn with one thumb!'
const TIPS = [
  'Every swing makes you stronger. Keep swinging!',
  'Your Corruption is your damage, too.',
  'Beat a stage, step on the pad, take the Wins.',
  'Stand in a training zone and your scythe trains by itself.',
  'Rebirth: more Corruption and more Wins, forever.',
  'Golden enemies drop extra Wins.',
  'A boss comes every few minutes. Join in!',
  'Two of the same pet make it stronger.',
  KEYS_TIP,
  'Come back tomorrow for a bigger daily reward.',
  'Finish all three daily quests for a bonus!',
  'Your scythe keeps drinking while you are away.',
]

/**
 * The backdrop, in plain CSS (no image to download): a violet night of round studs over the
 * lobby's paving, a great slash across it.
 */
const BACKDROP = [
  'radial-gradient(circle at 50% 42%, rgba(200, 60, 255, 0.5) 0, transparent 46vmin)',
  'radial-gradient(circle, rgba(255, 255, 255, 0.05) 0 26%, transparent 27%) 0 0 / 56px 56px',
  'linear-gradient(112deg, transparent 44%, #ff2f6a 44.2% 45%, #7a1030 45% 55%, #ff2f6a 55% 55.8%, transparent 56%)',
  'linear-gradient(180deg, #1c0d30 0%, #3c1660 60%, #22102f 100%)',
].join(', ')

/** Waiting for a room longer than this (ms), the tip makes way for why. */
const LONG_WAIT_MS = 6000

/**
 * Full-screen loading overlay. Progress is drei's asset loader progress, blended with a
 * time-based creep so a single large download never looks frozen, and it only reaches
 * 100% when you're in: the scene drawn, a room joined and your save there.
 *
 * @param {{ built: boolean, done: boolean }} props `built` once the scene is up
 */
export function LoadingScreen({ built, done }) {
  const { progress } = useProgress()
  const [creep, setCreep] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [long, setLong] = useState(false)
  const wait = useGame((s) => s.net.message)
  const stuck = useGame((s) => Boolean(s.net.stuck))
  const touch = useTouch()
  const [picked] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)])
  const tip = touch && picked === KEYS_TIP ? TOUCH_TIP : picked

  useEffect(() => {
    if (done) return undefined
    const id = setInterval(() => setCreep((c) => c + ((built ? 99 : 90) - c) * 0.06), 120)
    return () => clearInterval(id)
  }, [built, done])

  useEffect(() => {
    if (!built || done) return undefined
    const id = setTimeout(() => setLong(true), LONG_WAIT_MS)
    return () => clearTimeout(id)
  }, [built, done])

  useEffect(() => {
    if (!done) return undefined
    const id = setTimeout(() => setHidden(true), 450)
    return () => clearTimeout(id)
  }, [done])

  if (hidden) return null
  const shown = done ? 100 : Math.max(creep, Math.min(95, progress * 0.95))

  return (
    <div
      className="pp-font absolute inset-0 z-[100] flex flex-col items-center justify-center transition-opacity duration-500"
      style={{
        opacity: done ? 0 : 1,
        background: BACKDROP,
        // By height as well: on a phone held sideways it all has to fit.
        gap: 'min(32px, 3vh)',
      }}
    >
      <Icon name="scythe:corrupted" size={stuck ? 'min(170px, 15vh, 34vw)' : 'min(170px, 26vh, 34vw)'} className="pp-bounce" />

      {/* The game's name, tilted like a sticker. (On a layer of its own: tilted as they're drawn, Chrome leaves gradient letters out at some sizes.) */}
      <h1 className="m-0 flex flex-col items-center text-center leading-none" style={{ transform: 'rotate(-3deg)', willChange: 'transform', fontWeight: 'inherit' }}>
        <span style={{ fontSize: 'clamp(34px, min(8.4vw, 17vh), 104px)' }}>
          <StrokeText stroke="0.15em" gradient="linear-gradient(180deg, #ffd9f4 0%, #ff5ce8 48%, #a02cff 100%)">
            +1 CORRUPTED
          </StrokeText>
        </span>
        <span style={{ fontSize: 'clamp(26px, min(6vw, 12vh), 74px)' }}>
          <StrokeText stroke="0.16em" gradient="linear-gradient(180deg, #ffffff 0%, #ffe36b 50%, #ffb21e 100%)">
            SCYTHE EVOLUTION
          </StrokeText>
        </span>
        <span className="text-sm md:text-xl" style={{ marginTop: '0.5em' }}>
          <StrokeText stroke={5}>SWING • FIGHT • WIN • REBIRTH</StrokeText>
        </span>
      </h1>

      <div className="w-[min(560px,80vw)]">
        <div className="relative h-9 rounded-xl border-4 border-black bg-black/40">
          <div
            // Scaled, not resized: it moves while the game is starting up, and a transform
            // never needs a layout.
            className="h-full origin-left rounded-md transition-transform duration-200"
            style={{ transform: `scaleX(${shown / 100})`, background: '#ff3d5e' }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-lg">
            <StrokeText stroke={5}>{done ? 'READY!' : `LOADING ${Math.round(shown)}%`}</StrokeText>
          </div>
        </div>
        {/* One line, however long: a little wider than the bar on a phone held upright. */}
        <p className="mt-2 text-center" style={{ margin: '8px -8vw 0', fontSize: 'min(18px, 3.5vw)' }}>
          <StrokeText stroke={4}>{done ? tip : stuck ? 'No connection. Your progress is safe!' : long ? (wait ?? 'Finding you a room…') : tip}</StrokeText>
        </p>
        {stuck && !done && (
          <div className="mt-2 flex justify-center">
            <ChunkyButton face={COLORS.purple} onClick={playUnsaved} radius={16} border={4} style={{ height: 'max(36px, min(48px, 6vh))', padding: '0 20px' }}>
              <span style={{ fontSize: 16 }}>
                <StrokeText stroke={4}>Play without saving</StrokeText>
              </span>
            </ChunkyButton>
          </div>
        )}
      </div>
    </div>
  )
}

export default LoadingScreen
