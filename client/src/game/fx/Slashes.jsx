import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector4 } from 'three'

import { AURAS, RIFT, SCYTHES } from '@shared/balance'
import { waveAt } from '@shared/boss'
import { ARENA, groundAt, portalAt, PORTALS } from '@shared/world'

import { remotePlayers } from '../../net/remotePlayers'
import { getQuality } from '../../store/quality'
import { isGiant, topOf } from '../actors/people'
import { avatars } from '../avatar/avatars'
import { runtime } from '../runtime'
import { FOR_SALE } from '../scythes/models'
import { arcs, KIND } from './arcs'
import { AURA_LOOKS } from './auraLooks'

/**
 * Everything made of light, in one draw call: the arcs of the scythes, the circles and flames of the auras,
 * the red circles where a blast is coming, the waves of the room's boss, the burst when somebody falls and the health bars
 * over foes, and the wisps round a blade. A strip of quads bent into shape by the vertex shader; no textures.
 */

const MAX = 124
const STEPS = 28

const vertexShader = /* glsl */ `
  attribute vec4 aAt;     // x, y, z, turned
  attribute vec4 aShape;  // from, sweep, inner, outer
  attribute vec4 aLook;   // r, g, b, how far through (0-1)
  attribute vec2 aKind;   // which, lean
  varying vec2 vUv;
  varying vec4 vLook;
  varying float vKind;
  varying float vAngle;
  varying vec4 vHow;
  varying vec3 vOther;
  varying vec2 vFlat;
  uniform vec4 uCircle[AURAS_N];
  uniform vec4 uFlame[AURAS_N];
  uniform vec3 uBack[AURAS_N];
  uniform vec3 uHeart[AURAS_N];
  void main() {
    float along = uv.x;
    float across = uv.y;
    vUv = uv;
    vLook = aLook;
    vKind = aKind.x;
    vec3 at;
    // (An aura says which it is where the others say how far they are.)
    int which = int(aLook.w + 0.5);
    vHow = vec4(0.0);
    vOther = vec3(0.0);
    vFlat = vec2(0.0);
    if (aKind.x > 6.5 && aKind.x < 7.5) {
      // Upright behind you, whichever way it's looked at.
      vHow = uFlame[which];
      vOther = uHeart[which];
      vAngle = aAt.w;
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 back = normalize(cross(vec3(0.0, 1.0, 0.0), right));
      vec3 p = aAt.xyz + right * (along - 0.5) * aShape.z + back * 0.6 + vec3(0.0, across * aShape.w, 0.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      return;
    }
    if (aKind.x > 0.5 && aKind.x < 1.5) {
      vHow = uCircle[which];
      vOther = uBack[which];
      vFlat = vec2(sin(along * 6.28319), cos(along * 6.28319)) * across;
    }
    if (aKind.x > 3.5 && aKind.x < 4.5) {
      // A bar, facing you.
      vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0);
      mv.xy += vec2((along - 0.5) * aShape.w, (across - 0.5) * aShape.z);
      gl_Position = projectionMatrix * mv;
      return;
    }
    if (aKind.x > 5.5 && aKind.x < 7.5) {
      // Facing you, just behind the blade.
      vAngle = aShape.x;
      vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0);
      mv.xyz += vec3((along - 0.5) * aShape.w, (across - 0.42) * aShape.w, -0.3);
      gl_Position = projectionMatrix * mv;
      return;
    }
    float a = aShape.x + aShape.y * along;
    vAngle = a;
    if (aKind.x > 2.5 && aKind.x < 3.5) {
      float grown = aShape.w * (0.35 + 0.65 * sqrt(aLook.w));
      vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0);
      mv.xy += vec2(sin(a + aAt.w), cos(a + aAt.w)) * across * grown;
      gl_Position = projectionMatrix * mv;
      return;
    }
    float r = mix(aShape.z, aShape.w, across);
    if (aKind.x < 0.5) {
      // Thin at its tail, and a little wider as it goes.
      r = mix(aShape.w, r, 0.25 + 0.75 * smoothstep(0.0, 0.6, along)) * (0.86 + 0.14 * sqrt(aLook.w));
    }
    vec3 p = vec3(sin(a) * r, 0.0, cos(a) * r);
    if (aKind.x > 7.5) {
      // A wave: rises towards its front, higher here and lower there.
      float crest = across * across * (1.15 + 0.16 * sin(a * 14.0 + aAt.w * 9.0));
      gl_Position = projectionMatrix * viewMatrix * vec4(aAt.xyz + p + vec3(0.0, crest, 0.0), 1.0);
      return;
    }
    float cl = cos(aKind.y), sl = sin(aKind.y);
    p.xy = vec2(p.x * cl, p.x * sl);
    float cy = cos(aAt.w), sy = sin(aAt.w);
    at = aAt.xyz + vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vLook;
  varying float vKind;
  varying float vAngle;
  varying vec4 vHow;
  varying vec3 vOther;
  varying vec2 vFlat;
  uniform float uTime;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  /** A line at 0, "wide" to either side, as sharp as the screen allows. */
  float line(float d, float wide, float soft) { return 1.0 - smoothstep(wide, wide + soft, abs(d)); }
  /** How far inside a blaze (u, y) is: one round body with "count" tongues on it, each up and down in its own time. */
  float blaze(float u, float y, float count, float wide, float tall, float t) {
    float bent = u + 0.09 * sin(y * 5.5 - t * 3.6) * (y + 0.1);
    float c = bent / wide * count * 0.5 + 0.5 * count;
    float id = floor(c);
    float side = abs(c - id - 0.5) * 2.0;
    float h = hash(id + count * 3.0 + floor(wide * 40.0));
    float beat = 0.7 + 0.3 * sin(t * (2.6 + h * 2.2) + h * 20.0);
    float e = min(1.0, abs(bent) / wide);
    float up = tall * sqrt(1.0 - e * e) * (0.66 + 0.34 * beat * (0.5 + 0.5 * cos(side * 3.14159)));
    return min(up - y, (wide * (0.66 + 0.34 * smoothstep(0.0, 0.3, y)) - abs(bent)) * 1.3);
  }
  void main() {
    vec3 color = vLook.rgb;
    float age = vLook.w;
    float x = vUv.x;
    float y = vUv.y;
    float alpha;
    if (vKind < 0.5) {
      // Sweeps out, then burns off from the tail.
      float head = min(1.0, age * 2.6);
      float tail = clamp((age - 0.25) * 1.5, 0.0, 1.0);
      alpha = (1.0 - smoothstep(head - 0.07, head, x)) * smoothstep(tail - 0.05, tail + 0.55, x + 0.12);
      float streak = 0.88 + 0.12 * sin(y * 34.0 + sin(x * 9.0) * 3.0);
      alpha *= smoothstep(0.0, 0.32, y) * streak * (1.0 - age * age);
      color = mix(color, vec3(1.0), 0.8 * smoothstep(0.86, 0.97, y) + 0.15 * smoothstep(0.8, 1.0, x));
    } else if (vKind < 1.5) {
      // Rings with signs between them, thorns and a star inside, a light in the middle.
      // (From where it is on the ground: across the strip's triangles the angle isn't straight.)
      float far = length(vFlat);
      float angle = atan(vFlat.x, vFlat.y);
      float soft = fwidth(far) * 1.5;
      float r = far + 0.005 * sin(angle * 9.0 + 1.0);
      float lines = max(line(r - 0.97, 0.012, soft), line(r - 0.79, 0.014, soft));
      lines = max(lines, line(r - 0.745, 0.004, soft));
      lines = max(lines, line(r - 0.56, 0.01, soft));
      float cell = angle * 3.0239 + uTime * 0.5;
      float id = hash(mod(floor(cell), 19.0) + 3.0);
      float other = fract(id * 17.0);
      vec2 s = vec2(fract(cell) - 0.5, (r - 0.88) / 0.066);
      float sign = step(abs(s.x - (floor(id * 3.0) - 1.0) * 0.2), 0.075) * step(0.25, other);
      sign = max(sign, step(abs(s.y - (other - 0.5) * 1.7), 0.2) * step(abs(s.x), 0.3));
      sign = max(sign, step(abs(s.x - s.y * (other > 0.5 ? 0.28 : -0.28)), 0.075) * step(id, 0.6));
      lines = max(lines, sign * step(abs(s.y), 1.0));
      float a = angle + vHow.z * r - uTime * 0.35;
      float thorn = abs(fract(a * vHow.x * 0.15915) - 0.5) * 2.0;
      lines = max(lines, step(0.15, r) * smoothstep(0.0, 0.08, (0.54 - r) * 0.95 - thorn));
      if (vHow.y > 0.5) {
        // A star of straight lines, each point joined to the next but one.
        float part = 6.28319 / vHow.y;
        float b = angle + uTime * 0.2;
        b = abs(b - part * floor(b / part + 0.5));
        float d = 0.77 * cos(part);
        lines = max(lines, step(r, 0.79) * max(line(r * cos(b) - d, 0.009, soft), line(r * cos(part - b) - d, 0.009, soft)));
      }
      float wave = fract(uTime * 0.45);
      float light = 1.0 - smoothstep(0.1, 0.56 - 0.3 * thorn, r);
      alpha = max(lines * 0.96, 0.5 + 0.16 * line(r - wave, 0.02, 0.14) * (1.0 - wave));
      color = mix(mix(vOther, color, 0.35 * line(r - wave, 0.02, 0.14)), color, lines);
      color = mix(color, vec3(1.0), light * 0.85);
      alpha = max(alpha, light * 0.8) * (1.0 - smoothstep(0.982, 0.992, far));
    } else if (vKind < 2.5) {
      alpha = 0.22 + 0.4 * step(y, age) + 0.5 * step(0.93, y);
    } else if (vKind < 3.5) {
      float w = abs(fract(vAngle * 2.7) - 0.5) * 2.0;
      float w2 = abs(fract(vAngle * 1.7514 + 0.3) - 0.5) * 2.0;
      // (Broad and rounded: petals of light.)
      float wide = step(y, 0.42 + 0.5 * sqrt(w));
      float lit = step(y, 0.24 + 0.4 * sqrt(w2));
      alpha = max(wide * 0.5, lit * 0.85) * (1.0 - age * age);
      color = mix(color, vec3(1.0), 0.25 + 0.55 * lit);
    } else if (vKind < 4.5) {
      // Black all round, then what's left.
      bool rim = x < 0.025 || x > 0.975 || y < 0.17 || y > 0.83;
      alpha = 0.92;
      color = rim ? vec3(0.05) : (x < age ? color * (0.86 + 0.2 * step(0.5, y)) : vec3(0.16, 0.16, 0.2));
    } else if (vKind > 7.5) {
      // Clear at its back, foam along its front.
      float foam = step(0.84 + 0.07 * sin(vAngle * 40.0 + uTime * 5.0), y);
      float band = 0.8 + 0.2 * step(0.5, fract(y * 3.0 - uTime * 1.5));
      alpha = max(smoothstep(0.0, 0.75, y) * 0.78 * band, foam * 0.96) * age;
      color = mix(color, vec3(1.0), 0.85 * foam);
    } else if (vKind > 6.5) {
      // A blaze round you, its tongues licking up over your head: three, one in the other, brighter further in.
      float u = (x - 0.5) * 2.0;
      float t = uTime + vAngle;
      float outer = blaze(u, y, vHow.x, 0.74, vHow.z * 0.84, t);
      float inner = blaze(u, y, vHow.x - 1.0, 0.6, vHow.z * 0.68, t * 1.2 + 2.0);
      float core = blaze(u, y, vHow.x - 2.0, 0.44, vHow.z * 0.54, t * 1.4 + 5.0);
      float edge = fwidth(outer) + 0.012;
      float body = smoothstep(0.0, edge, outer);
      color = mix(color, vOther, 0.55 * smoothstep(0.0, edge, inner) + 0.45 * smoothstep(0.0, edge, core));
      color = mix(color, vec3(1.0), 0.35 * smoothstep(0.0, edge, core));
      alpha = max(body * 0.72, 0.3 * smoothstep(-0.12, 0.0, outer)) * smoothstep(0.0, 0.08, y);
      float kind = vHow.w;
      if (kind > 3.5) {
        // Lightning, gone again at once.
        float when = floor(t * 7.0);
        float way = (hash(when) - 0.5) * 1.5;
        float jag = abs(fract(y * 3.5 + hash(when + 2.0)) - 0.5) - 0.25;
        float bolt = line(u - way * (0.4 + y * 0.7) - jag * 0.5, 0.025, 0.03) * step(0.3, hash(when + 5.0)) * step(y, 0.92);
        alpha = max(alpha, bolt);
        color = mix(color, vec3(1.0, 1.0, 0.75), bolt);
      } else if (kind > 0.5) {
        // Bits that rise and get smaller.
        vec2 g = vec2(u * 3.0 + 0.3 * sin(t + y * 5.0), y * 4.0 - t * 1.1);
        g.y += hash(floor(g.x) + 7.0) * 3.0;
        float n = hash(floor(g.x) + floor(g.y) * 17.0);
        vec2 c = fract(g) - 0.5;
        float size = 0.17 * (1.05 - y);
        float d = kind < 1.5 ? max(abs(c.x), abs(c.y)) : kind < 2.5 ? abs(length(c) - size * 0.75) + size * 0.65 : abs(c.x) * 1.4 + abs(c.y) * 0.8;
        float bit = step(0.55, n) * step(d, size) * step(0.08, y);
        alpha = max(alpha, bit * 0.95);
        color = mix(color, mix(vOther, vec3(1.0), 0.45), bit);
      }
    } else if (vKind > 5.5) {
      // Two tongues of soft light, licking up.
      vec2 q = vec2(x, y) * 2.0 - 1.0;
      float t = vAngle;
      q.x += 0.2 * sin(q.y * 4.0 - t * 2.6) * (y + 0.2);
      float body = 1.0 - length(vec2(q.x * (1.1 + y * 0.9), q.y * 0.95 + 0.12));
      float lick = 0.62 + 0.38 * sin(q.x * 9.0 + sin(q.y * 5.0 - t * 3.1) * 1.8);
      alpha = clamp(body, 0.0, 1.0) * (0.45 + 0.75 * lick) * age;
      color = mix(color, vec3(1.0), 0.45 * smoothstep(0.45, 0.9, body * lick * 1.6));
    } else {
      // Two rings with marks between them, and rays inside.
      float marks = step(0.45, fract(vAngle * 3.5014)) * step(0.3, fract(vAngle * 11.141)) * step(0.72, y) * step(y, 0.84);
      float rings = step(0.64, y) * step(y, 0.67) + step(0.9, y) * step(y, 0.95) + step(0.3, y) * step(y, 0.33);
      float rays = step(0.86, fract(vAngle * 2.5465)) * step(0.33, y) * step(y, 0.64);
      alpha = min(1.0, marks + rings + rays) * 0.95 + 0.16;
    }
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(color, min(alpha, 1.0));
  }
`

/** The colours as the screen has them. */
const screen = (hex) => new Color(hex).convertLinearToSRGB()
/** What the shader has to know of each aura, in the order of AURAS; and by id what each instance says. */
const LOOKS = AURAS.map(({ id }) => AURA_LOOKS[id])
const AURA = Object.fromEntries(LOOKS.map((l, i) => [AURAS[i].id, { i, line: screen(l.line), flame: screen(l.flame[0]) }]))
const uniforms = () => ({
  uTime: { value: 0 },
  uCircle: { value: LOOKS.map((l) => new Vector4(l.rays, l.star, l.twist, 0)) },
  uFlame: { value: LOOKS.map((l) => new Vector4(l.licks, 0, l.tall, l.spark)) },
  uBack: { value: LOOKS.map((l) => screen(l.back)) },
  uHeart: { value: LOOKS.map((l) => screen(l.flame[1])) },
})
const SLASH_COLORS = Object.fromEntries(SCYTHES.map((s) => [s.id, screen(s.slash)]))
const WISP = 1.05
const RED = screen('#ff2030')
const GREEN = screen('#4be838')
const GOLD = screen('#ffc62a')
const CYAN = screen('#5fe8ff')
const WATER = screen('#38b6ff')
const BLOOD = screen('#ff2f58')
/** How broad a wave is (m). */
const BROAD = 3.4
const TURN = Math.PI * 2

let at
let shape
let look
let kindOf
let n = 0

function put(kind, x, y, z, yaw, tilt, from, sweep, inner, outer, color, through) {
  if (n >= MAX) return
  at.setXYZW(n, x, y, z, yaw)
  shape.setXYZW(n, from, sweep, inner, outer)
  look.setXYZW(n, color.r, color.g, color.b, through)
  kindOf.setXY(n, kind, tilt)
  n += 1
}

/** One frame: everything there is to show, written into the buffers. */
function draw({ geometry, material }, camera, time, delta) {
  if (!at) return
  const dt = Math.min(delta, 0.05)
  n = 0
  material.uniforms.uTime.value = time

  const { petsDistance: near, glowDistance: glow } = getQuality()
  for (const a of avatars) {
    const aura = AURA[a.aura]
    if (!aura || !a.visible) continue
    const far = Math.hypot(camera.position.x - a.x, camera.position.z - a.z)
    if (far > near) continue
    const floor = groundAt(a.x, a.z)
    put(KIND.AURA, a.x, floor + 0.13, a.z, 0, 0, 0, TURN, 0, 2.2 + aura.i * 0.07, aura.line, aura.i)
    if (far < glow) put(KIND.FLAME, a.x, Math.max(a.y, floor), a.z, aura.i * 2.3, 0, 0, 0, 4.9 + aura.i * 0.05, 4.9 + aura.i * 0.05, aura.flame, aura.i)
  }
  // Light round the blades. The turned angle is a clock here, everyone's a little off the next.
  let i = 0
  for (const a of avatars) {
    i += 1
    if (!a.visible || Math.hypot(camera.position.x - a.x, camera.position.z - a.z) > glow) continue
    put(KIND.WISP, a.blade.x, a.blade.y, a.blade.z, 0, 0, time + i * 1.7, 0, 0, 2.9, SLASH_COLORS[a.scythe] ?? SLASH_COLORS.farm, WISP)
  }
  for (const { index, blade } of FOR_SALE) {
    if (Math.hypot(camera.position.x - blade.x, camera.position.z - blade.z) > glow * 1.6) continue
    put(KIND.WISP, blade.x, blade.y, blade.z, 0, 0, time + index * 1.7, 0, 0, 3.9, SLASH_COLORS[SCYTHES[index].id], WISP)
  }
  const { player, blasts, waves, boss, fight, fallen, health } = runtime
  const now = performance.now()
  for (const b of blasts) put(KIND.BLAST, b.x, 0.15, b.z, 0, 0, 0, TURN, 0, b.r, RED, (now - b.from) / (b.at - b.from))
  for (const w of waves) {
    if (now < w.at) continue
    const r = waveAt(now - w.at)
    if (r < ARENA.r + 0.4) put(KIND.WAVE, ARENA.x, 0.16, ARENA.z, time, 0, 0, TURN, Math.max(0, r - BROAD), r, boss.kind === 'kraken' ? WATER : BLOOD, 1)
  }
  // The circles of signs in front of the portals, bigger with you on it.
  if (player.position.z > 0) {
    const on = portalAt(player.position.x, player.position.z)
    for (const p of PORTALS) put(KIND.RUNES, p.x, 0.14, p.z - 0.6, time * 0.3, 0, 0, TURN, 0, p.r * (p === on ? 1.24 : 1.12), p.id === 'friends' ? GREEN : p.id === 'boss' && boss.up ? GOLD : CYAN, 0)
  }

  if (fight.wave) {
    for (const f of fight.wave.foes) {
      if (f.hp <= 0 || isGiant(f)) continue
      const chest = f.kind === 'chest'
      put(KIND.BAR, f.x, topOf(f) + (f.boss ? 0.6 : 0.42), f.z, 0, 0, 0, 0, f.boss ? 0.42 : 0.3, f.boss ? 3.4 : 1.7, chest || f.golden ? GOLD : f.boss ? RED : GREEN, f.hp / f.max)
    }
  }

  // Friends down in the Rift: a ring that fills as you stand by them. And the health of those you fight.
  for (const [id, share] of fallen) {
    const r = remotePlayers.get(id)
    if (r) put(KIND.BLAST, r.position.x, 0.16, r.position.z, 0, 0, 0, TURN, 0, RIFT.near, GREEN, Math.max(0.12, share))
  }
  if (health.size) {
    for (const r of remotePlayers.values()) {
      const share = health.get(r.sessionId)
      if (share > 0 && r.avatar.visible) put(KIND.BAR, r.position.x, r.position.y + 3.05, r.position.z, 0, 0, 0, 0, 0.32, 1.9, RED, share)
    }
  }

  for (const a of arcs) {
    if (a.age >= 1) continue
    a.age += dt / a.life
    if (a.age >= 1) continue
    const { who } = a
    if (who && !who.visible) continue
    put(a.kind, who ? who.x : a.x, (who ? who.y : 0) + a.y, who ? who.z : a.z, a.yaw, a.tilt, a.from, a.sweep || TURN, a.inner, a.outer, a.color, a.age)
  }
  geometry.instanceCount = n
  if (!n) return
  at.needsUpdate = shape.needsUpdate = look.needsUpdate = kindOf.needsUpdate = true
}

export function Slashes() {
  const camera = useThree((s) => s.camera)
  const mesh = useMemo(() => {
    const strip = new PlaneGeometry(1, 1, STEPS, 1)
    const g = new InstancedBufferGeometry()
    g.setIndex(strip.index)
    g.setAttribute('position', strip.getAttribute('position'))
    g.setAttribute('uv', strip.getAttribute('uv'))
    for (const [name, size] of [['aAt', 4], ['aShape', 4], ['aLook', 4], ['aKind', 2]]) {
      const a = new InstancedBufferAttribute(new Float32Array(MAX * size), size)
      a.setUsage(DynamicDrawUsage)
      g.setAttribute(name, a)
    }
    g.instanceCount = 0
    const made = new Mesh(g, new ShaderMaterial({ defines: { AURAS_N: AURAS.length }, uniforms: uniforms(), vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide }))
    made.frustumCulled = false
    made.renderOrder = 6
    return made
  }, [])
  useEffect(() => {
    const { attributes } = mesh.geometry
    at = attributes.aAt
    shape = attributes.aShape
    look = attributes.aLook
    kindOf = attributes.aKind
    return () => {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }, [mesh])

  useFrame((state, delta) => draw(mesh, camera, state.clock.elapsedTime, delta))

  return <primitive object={mesh} />
}

export default Slashes
