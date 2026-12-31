import { Color, MeshBasicMaterial, MeshLambertMaterial, Vector3 } from 'three'

import { PORTAL_PITCH, PORTALS } from '@shared/world'

import { getQuality } from '../store/quality'
import { LIGHTS } from './sceneStyle'

/**
 * The toy-brick look, done in the shader instead of with textures.
 *
 * Every block in the world shares one material that draws the studs, checker squares,
 * planks and so on from world position. That keeps texture memory at zero for the whole
 * world and lets thousands of differently sized boxes share one InstancedMesh: world-space
 * patterns tile identically whatever the scale.
 *
 * The world fills the screen, so what this shader does for each pixel is most of what a
 * weak GPU spends on the game. As much as can be is worked out at the corners instead: a
 * surface's two colours, lit and ready for the screen, and where its squares and studs
 * fall. A pixel only picks one of the two colours and darkens it on a stud's edge. The
 * few patterns that move or twinkle (`MOVING`) need more, so they are a material apart.
 *
 * Which pattern a surface gets is per instance (or per vertex, for merged meshes) via
 * the `aStyle` attribute, using the ids below.
 */
export const STYLE = {
  /** Plain colour with studs. */
  STUDS: 0,
  /** Big 4 m checker blocks of the colour and a deeper one: the walls. */
  CHECKER: 1,
  /** The lawn: 8 m squares of two close greens. */
  LAWN: 2,
  /** Horizontal bands up a wall, two close shades. */
  BANDS: 3,
  /** Plain, no pattern. */
  SMOOTH: 4,
  /** Self-lit. */
  GLOW: 5,
  /** Planks across the floor, light and dark. */
  PLANK: 6,
  /** Paving: 8 m squares in two close shades. */
  TILES: 7,
  /** Glowing goo, flowing in waves of the colour and white. */
  NEON: 8,
  /** Vertical stripes (along X) of the colour and cream: roof undersides, wallpaper. */
  STRIPES: 9,
  /** Slow ripples, self-lit: pools. */
  WATER: 10,
  /** The colour with twinkling stars. */
  STARS: 11,
  /** Hue runs across the surface. */
  RAINBOW: 12,
  /** The portals: light of the colour spiralling into their middles. */
  SWIRL: 13,
}
/** How high the middle of a portal is, and how wide it is. */
export const SWIRL_AT = { y: 4.8, r: 3.7 }

/** Shared clock for animated styles; the World advances it once per frame. */
export const toyTime = { value: 0 }

/** The patterns that move or glow in their own way: `movingMaterial` draws them. */
const MOVING = new Set([STYLE.NEON, STYLE.WATER, STYLE.STARS, STYLE.RAINBOW, STYLE.SWIRL])
export const isMoving = (style) => MOVING.has(style)

/**
 * One round stud a cell, drawn the way the light catches it: bright along the rim towards the
 * sun (upper left), dark along the other side with a little shadow beyond it. Fades to its
 * average once cells shrink to a few pixels, so distant walls don't shimmer.
 */
export const studGLSL = /* glsl */ `
  float toyStud(vec2 p) {
    vec2 w = fwidth(p);
    float aa = max(max(w.x, w.y), 1e-4);
    vec2 c = fract(p) - 0.5;
    float r = length(c);
    float side = dot(c, vec2(-0.64, 0.77)) / max(r, 1e-3);
    float soft = 0.022 + 0.6 * aa;
    // The top is a touch brighter than the brick, the rim round it light or dark by its side.
    float top = 1.0 - smoothstep(0.31 - soft, 0.31 + soft, r);
    float rim = 1.0 - smoothstep(0.0, 0.035 + soft, abs(r - 0.315) - 0.012);
    float shade = 0.05 * top + rim * (side > 0.0 ? 0.2 * side : 0.4 * side);
    float drop = length(c - vec2(0.05, -0.06));
    shade -= 0.16 * (1.0 - top) * (1.0 - smoothstep(0.3, 0.36 + soft, drop));
    return 1.0 + mix(shade, -0.03, smoothstep(0.12, 0.3, aa));
  }
`

const linear = (color) => {
  const { r, g, b } = new Color(color)
  return `vec3(${r.toFixed(5)}, ${g.toFixed(5)}, ${b.toFixed(5)})`
}
const sun = new Vector3(...LIGHTS.sunDirection).normalize()

/**
 * For lighting at the corners instead of at every pixel: `toyLight(n)`, the scene's sky fill
 * and sun on a surface facing `n`, as three's Lambert works them out, and `toyScreen(c)`, a
 * colour made ready for the screen (then leave out three's `colorspace_fragment`).
 */
export const lightGLSL = /* glsl */ `
  vec3 toyLight(vec3 n) {
    vec3 fill = mix(${linear(LIGHTS.hemiGround)}, ${linear(LIGHTS.hemiSky)}, 0.5 * n.y + 0.5) * ${(LIGHTS.hemiIntensity / Math.PI).toFixed(5)};
    float facing = max(0.0, dot(n, vec3(${sun.toArray().map((v) => v.toFixed(5))})));
    return fill + ${linear(LIGHTS.sunColor)} * (facing * ${(LIGHTS.sunIntensity / Math.PI).toFixed(5)});
  }
  vec3 toyScreen(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
  }
`

/** Where a vertex is in the world, and which way it faces: `toyAt` and `toyN`. */
const placeGLSL = /* glsl */ `
  vec4 toyAt = vec4(transformed, 1.0);
  vec3 toyN = normal;
  #ifdef USE_INSTANCING
    toyAt = instanceMatrix * toyAt;
    toyN = mat3(instanceMatrix) * toyN;
  #endif
  toyAt = modelMatrix * toyAt;
  toyN = normalize(mat3(modelMatrix) * toyN);
`

export const STUD_SCALE = 1.12

const stillVertexHead = /* glsl */ `
  attribute float aStyle;
  varying vec3 vToyEven;
  varying vec3 vToyOdd;
  varying vec3 vToyCell;
  varying vec2 vToyStud;
  varying float vToyFlip;
  #ifdef TOY_LIT
    varying float vToyGlow;
  #else
    ${lightGLSL}
  #endif
`

/**
 * The squares of a pattern are counted along x, y and z (`cell`, a square a unit; 0.5 where
 * they don't matter) and take the `even` or the `odd` colour in turn.
 */
const stillVertexBody = /* glsl */ `
  {
    ${placeGLSL}
    vec3 at = toyAt.xyz;
    vec3 inside = at - toyN * 0.05;
    vec3 an = abs(toyN);
    bool level = an.y > 0.5;
    // Planar projection along the dominant axis keeps studs square on every face.
    vec2 stud = level ? vec2(at.x, -at.z) : (an.x > 0.5 ? at.zy : at.xy);
    vec3 even = vColor.rgb;
    vec3 odd = even;
    vec3 cell = vec3(0.5);
    float flip = 2.0;
    float glow = 0.0;
    float style = aStyle + 0.5;
    if (style < 1.0) {
      // Studs only.
    } else if (style < 2.0) {
      cell = inside / 4.0 + 0.001;
      odd *= vec3(0.93, 0.86, 0.8);
      // A few squares break the rhythm, as if the blocks had been put up by hand.
      flip = 0.82;
    } else if (style < 3.0) {
      cell.xz = at.xz / 8.0 + 0.5;
      even *= 0.8;
    } else if (style < 4.0) {
      cell.y = at.y / 3.2;
      even *= level ? 1.0 : 0.88;
    } else if (style < 6.0) {
      stud = vec2(0.0);
      glow = style > 5.0 ? 0.75 : 0.0;
    } else if (style < 7.0) {
      cell.z = at.z / 1.7;
      even *= 0.7;
    } else if (style < 8.0) {
      cell.xz = at.xz / 8.0 + 0.5;
      even *= 0.74;
    } else {
      cell.x = at.x / 2.4 + 0.5;
      even *= 0.86;
      if (toyN.y < -0.5) odd = vec3(0.62, 0.86, 0.76);
    }
    #ifdef TOY_LIT
      vToyGlow = glow;
    #else
      vec3 light = toyLight(toyN) + glow;
      even = toyScreen(even * light);
      odd = toyScreen(odd * light);
    #endif
    vToyEven = even;
    vToyOdd = odd;
    vToyCell = cell;
    vToyStud = stud * ${STUD_SCALE};
    vToyFlip = flip;
  }
`

const stillFragmentHead = /* glsl */ `
  varying vec3 vToyEven;
  varying vec3 vToyOdd;
  varying vec3 vToyCell;
  varying vec2 vToyStud;
  varying float vToyFlip;
  #ifdef TOY_LIT
    varying float vToyGlow;
  #endif
  ${studGLSL}
`

const stillFragmentBody = /* glsl */ `
  {
    vec3 cell = floor(vToyCell);
    float odd = mod(cell.x + cell.y + cell.z, 2.0);
    vec2 q = fract((cell.xz + cell.y * 7.0) * vec2(0.1031, 0.1137));
    q += dot(q, q.yx + 33.33);
    odd = abs(odd - step(vToyFlip, fract((q.x + q.y) * q.x)));
    float stud = toyStud(vToyStud);
    #ifdef TOY_LIT
      diffuseColor.rgb = mix(vToyEven, vToyOdd, odd) * stud;
      totalEmissiveRadiance += diffuseColor.rgb * vToyGlow;
    #else
      // These colours are the screen's own already, where half as much shade looks the same.
      diffuseColor.rgb = mix(vToyEven, vToyOdd, odd) * (0.5 + 0.5 * stud);
    #endif
  }
`

const movingVertexHead = /* glsl */ `
  attribute float aStyle;
  varying vec3 vToyPos;
  varying vec3 vToyNormal;
  varying float vToyStyle;
  #ifndef TOY_LIT
    varying vec3 vToyLight;
    ${lightGLSL}
  #endif
`

const movingVertexBody = /* glsl */ `
  {
    ${placeGLSL}
    vToyPos = toyAt.xyz;
    vToyNormal = toyN;
    vToyStyle = aStyle;
    #ifndef TOY_LIT
      vToyLight = toyLight(toyN);
    #endif
  }
`

const movingFragmentHead = /* glsl */ `
  uniform float uTime;
  varying vec3 vToyPos;
  varying vec3 vToyNormal;
  varying float vToyStyle;
  #ifndef TOY_LIT
    varying vec3 vToyLight;
  #endif
  ${studGLSL}

  float toyHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  vec3 toyHue(float h) {
    return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  }
`

const movingFragmentBody = /* glsl */ `
  #ifndef TOY_LIT
    vec3 totalEmissiveRadiance = vec3(0.0);
  #endif
  {
    vec3 an = abs(vToyNormal);
    bool level = an.y > 0.5;
    vec2 suv = level ? vec2(vToyPos.x, -vToyPos.z) : (an.x > 0.5 ? vToyPos.zy : vToyPos.xy);
    vec3 col = diffuseColor.rgb;
    float style = vToyStyle + 0.5;

    if (style < 9.0) {
      float wave = sin(vToyPos.x * 0.7 + uTime * 0.9) * 0.08 + sin(vToyPos.x * 0.27 - uTime * 0.5) * 0.09;
      float bar = abs(fract(vToyPos.z / 9.0 + wave + uTime * 0.04) - 0.5) * 2.0;
      col = mix(col, vec3(1.0), 0.34 * smoothstep(0.5, 0.56, bar) + 0.6 * smoothstep(0.84, 0.9, bar));
      totalEmissiveRadiance += col * (0.7 + 0.12 * sin(uTime * 3.0));
    } else if (style < 11.0) {
      col *= 0.97 + 0.05 * sin(vToyPos.x * 1.3 + vToyPos.z * 0.9 + uTime * 1.6);
      totalEmissiveRadiance += col * 0.3;
      col *= toyStud(suv * ${STUD_SCALE});
    } else if (style < 12.0) {
      vec2 cell = floor(suv * 0.9);
      float seed = toyHash(cell);
      float star = step(0.9, seed) * (1.0 - smoothstep(0.05, 0.17, length(fract(suv * 0.9) - 0.5)));
      totalEmissiveRadiance += vec3(star * (0.7 + 0.3 * sin(uTime * 2.0 + seed * 40.0)));
      col *= toyStud(suv * ${STUD_SCALE});
    } else if (style < 13.0) {
      col = mix(toyHue(fract((vToyPos.x + vToyPos.y + vToyPos.z) * 0.13 + uTime * 0.15)), vec3(1.0), 0.2);
      totalEmissiveRadiance += col * 0.45;
    } else {
      // Which of the row it is, counted west from the first.
      float nth = clamp(floor(0.5 - vToyPos.x / ${PORTAL_PITCH.toFixed(1)}), 0.0, ${(PORTALS.length - 1).toFixed(1)});
      vec2 at = vToyPos.xy - vec2(nth * -${PORTAL_PITCH.toFixed(1)}, ${SWIRL_AT.y.toFixed(2)});
      float far = length(at) / ${SWIRL_AT.r.toFixed(2)};
      float arm = sin(atan(at.y, at.x) * 5.0 + log(far + 0.05) * 6.0 + uTime * 2.4);
      float light = smoothstep(0.1, 0.55, arm) * smoothstep(0.02, 0.25, far);
      vec3 own = col;
      col = own * mix(0.05, 1.0, light);
      col = mix(col, mix(own, vec3(1.0), 0.8), smoothstep(0.7, 0.97, arm) * light + smoothstep(0.93, 0.97, far) + (1.0 - smoothstep(0.03, 0.12, far)));
      totalEmissiveRadiance += col;
      col = vec3(0.0);
    }

    diffuseColor.rgb = col;
  }
  #ifndef TOY_LIT
    diffuseColor.rgb = diffuseColor.rgb * vToyLight + totalEmissiveRadiance;
  #endif
`

/**
 * Pets (game/pets/): `aJoint` is where a corner's part turns and which part it is (PART in
 * designs.js); `aMove` how far one pet's legs, wings and tail are turned just now. Foes
 * (game/actors/) have arms instead (7 right, 8 left), and turn red by what `aMove.w` has over
 * 1, which is what it is where there's none.
 */
const petHead = /* glsl */ `
  attribute vec4 aJoint;
  attribute vec4 aMove;
  vec3 petTurn(vec3 p) {
    float part = aJoint.w + 0.5;
    if (part < 1.0) return p;
    float a = part < 2.0 ? aMove.z * 0.22 : part < 3.0 ? aMove.y : part < 4.0 ? -aMove.y : part < 5.0 ? aMove.x : part < 6.0 ? -aMove.x : part > 7.0 && part < 8.0 ? aMove.y : aMove.z;
    float c = cos(a);
    float s = sin(a);
    // Wings beat about z, the tail about y, the rest about x.
    if (part > 6.0 && part < 7.0) return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
    if (part > 2.0 && part < 4.0) return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
    return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
  }
`
const petVertex = (shader) =>
  shader
    .replace('#include <common>', `#include <common>\n${petHead}`)
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvec3 petN = petTurn(normal);')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = petN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = aJoint.xyz + petTurn(transformed - aJoint.xyz);')
    .replace('vec3 toyN = normal;', 'vec3 toyN = petN;')
    .replace('vec3 even = vColor.rgb;', 'vec3 even = mix(vColor.rgb, vec3(0.9, 0.03, 0.03), aMove.w - 1.0);')

/**
 * A toy material. `lit` ones are three's Lambert, lit pixel by pixel: only for HIGH, whose
 * blocks take realtime shadows. The others carry the light of sceneStyle.js in from their
 * corners, which on flat boxes comes to the same picture for a fraction of the work.
 *
 * Both read vertex colours, instance colours and `aStyle`.
 */
function createToyMaterial({ lit, moving = false, pets = false }) {
  const settings = { color: 0xffffff, vertexColors: true }
  const material = lit ? new MeshLambertMaterial(settings) : new MeshBasicMaterial(settings)
  if (lit) material.defines = { TOY_LIT: 1 }
  const [vertexHead, vertexBody] = moving ? [movingVertexHead, movingVertexBody] : [stillVertexHead, stillVertexBody]
  const [fragmentHead, fragmentBody] = moving ? [movingFragmentHead, movingFragmentBody] : [stillFragmentHead, stillFragmentBody]
  material.onBeforeCompile = (shader) => {
    if (moving) shader.uniforms.uTime = toyTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexHead}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${vertexBody}`)
    if (pets) shader.vertexShader = petVertex(shader.vertexShader)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentHead}`)
      .replace('#include <color_fragment>', moving ? `#include <color_fragment>\n${fragmentBody}` : fragmentBody)
    // Still colours leave their corners ready for the screen.
    if (!lit && !moving) shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', '')
  }
  material.customProgramCacheKey = () => `scythe-v1-${lit ? 'lit' : 'flat'}-${pets ? 'pets' : moving ? 'moving' : 'still'}`
  return material
}

/**
 * The shared toy materials. Everything toy-styled - blocks, props, arrows, trophies,
 * confetti - is drawn as instances through `toy`, so it compiles to a single shader program
 * however many systems use it; blocks whose pattern moves go through `moving`, and pets, whose
 * legs and wings do, through `pets`.
 *
 * Created lazily, for the graphics level there is now: a new one rebuilds the whole view.
 */
const shared = {}
export function sharedMaterials() {
  const lit = getQuality().shadows === 'realtime'
  const kind = lit ? 'lit' : 'flat'
  shared[kind] ??= { toy: createToyMaterial({ lit }), moving: createToyMaterial({ lit, moving: true }), pets: createToyMaterial({ lit, pets: true }) }
  return shared[kind]
}
