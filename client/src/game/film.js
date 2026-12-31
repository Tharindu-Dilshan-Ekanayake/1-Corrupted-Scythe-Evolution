import { scytheById, SCYTHE_INDEX } from '@shared/balance'

import { sfx } from '../audio/sfx'
import { getGame } from '../store/game'
import { swingArms, whirlArms } from './avatar/avatars'
import { slash, whirl } from './fx/arcs'
import { runtime } from './runtime'

/**
 * The few seconds a new player sees first: you, close up, swinging your scythe, then the way to
 * the stages. Any tap or key skips it. The camera asks `filmShot` where to stand.
 */

const FILM_MS = 4200
const film = { from: 0, swings: 0 }

export function startFilm() {
  film.from = performance.now()
  film.swings = 0
  runtime.player.frozen = true
  getGame().setFilm(true)
}

export function endFilm() {
  if (!film.from) return
  film.from = 0
  runtime.player.frozen = false
  runtime.camera.snap = true
  getGame().setFilm(false)
}

/** Seconds into it at which you swing; the last one is the whirl. */
const SWINGS = [0.5, 1.15, 2.1]

function act(seconds) {
  if (film.swings >= SWINGS.length || seconds < SWINGS[film.swings]) return
  const { avatar } = runtime
  const { scythe } = getGame().profile
  film.swings += 1
  if (film.swings < SWINGS.length) {
    swingArms(avatar)
    slash(avatar, scytheById(scythe).slash, SCYTHE_INDEX[scythe])
    sfx.swing(SCYTHE_INDEX[scythe])
  } else {
    whirlArms(avatar)
    whirl(avatar, '#b04cff')
    sfx.whirl()
  }
}

const ease = (t) => t * t * (3 - 2 * t)

/** While it runs: writes where the camera stands and looks into `at` and `look`, and returns true. */
export function filmShot(at, look) {
  if (!film.from) return false
  const t = (performance.now() - film.from) / FILM_MS
  if (t >= 1) {
    endFilm()
    return false
  }
  act((t * FILM_MS) / 1000)
  const { x, y, z } = runtime.player.position
  if (t < 0.45) {
    // Low in front of you, drifting past.
    const k = t / 0.45
    at.set(x - 3.6 + k * 1.6, y + 0.9 + k * 0.4, z - 4.6 + k * 0.5)
    look.set(x + 0.2, y + 1.5, z)
  } else {
    // Round behind you, and up, to where you play from.
    const k = ease((t - 0.45) / 0.55)
    const a = 2.3 * (1 - k)
    const far = 6 + k * 4.3
    at.set(x + Math.sin(a) * far, y + 1.4 + k * 4.7, z + Math.cos(a) * far)
    look.set(x, y + 1.6 + k * 0.6, z)
  }
  return true
}
