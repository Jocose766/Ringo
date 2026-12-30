import {
  ACTOR_SCALE_LIMITS,
  camera,
  clamp,
  lamp,
  mods,
  patterns,
  person,
  poses,
  prop,
  props,
  ratios,
  recipes,
  room,
  sensors,
  types,
  uid,
  MAX_LIGHTS,
  MAX_SHOTS,
  type PresetId,
  type Scene,
  type Project,
} from './project.ts'
type Row = Record<string, unknown>
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('方案结构或数值无效，已保留原场景')
}
function row(x: unknown) {
  check(x && typeof x === 'object' && !Array.isArray(x))
  return x as Row
}
function list(x: unknown, max: number) {
  check(Array.isArray(x) && x.length <= max)
  return x as unknown[]
}
function str(x: unknown) {
  check(typeof x === 'string')
  return x.slice(0, 48)
}
type Rules = Record<string, [number, number] | string[]>
function read<T extends Row>(defaults: T, v: unknown, rules: Rules, legacy = false): T {
  const src = row(v),
    out: Row = {}
  for (const [k, sample] of Object.entries(defaults)) {
    const x = legacy && src[k] === undefined ? sample : src[k],
      r = rules[k]
    check(typeof x === typeof sample)
    if (k === 'id') out[k] = uid()
    else if (typeof x === 'number') {
      check(Number.isFinite(x) && r && typeof r[0] === 'number')
      out[k] = clamp(x, r[0], Number(r[1]))
    } else if (typeof x === 'string') {
      if (r) check((r as string[]).includes(x))
      if (String(sample).startsWith('#')) check(/^#[0-9a-f]{6}$/i.test(x))
      out[k] = str(x)
    } else out[k] = x
  }
  return out as T
}
const pos: Rules = { x: [-6, 6], z: [-6, 6], yaw: [-180, 180] }
const legacyPresets: PresetId[] = [
  'classic', 'single-side', 'beauty-clamshell', 'color-editorial', 'lowkey-split',
  'back-rim', 'clean-highkey', 'back-rim', 'single-side',
]
function parsePreset(value: unknown): Scene['preset'] {
  if (typeof value === 'number') return legacyPresets[value] ?? ''
  return recipes.find((r) => r.id === value)?.id ?? ''
}
function parseScene(raw: unknown, old = false): Scene {
  const s = row(raw),
    cam = row(s.camera)
  const people = old
    ? [person()]
    : list(s.people, 4).map((v) =>
        read(person(), v, {
          ...pos,
          pose: Object.keys(poses),
          scale: ACTOR_SCALE_LIMITS,
          turn: [-75, 75],
          nod: [-35, 35],
          lean: [-30, 30],
          armL: [-15, 130],
          armR: [-15, 130],
          elbowL: [0, 135],
          elbowR: [0, 135],
        }),
      )
  check(people.length)
  if (old) {
    check(s.pose === 'portrait' || s.pose === 'neutral')
    people[0].pose = s.pose
  }
  return {
    people,
    preset: parsePreset(s.preset),
    lights: list(s.lights, MAX_LIGHTS).map((v) => {
      if (old)
        check(
          ['name', 'azimuth', 'intensity', 'temperature', 'height', 'distance', 'modifier', 'enabled'].every(
            (k) => k in row(v),
          ),
        )
      return read(
        lamp(),
        { followFace: false, ...row(v) },
        {
          azimuth: [-180, 180],
          height: [0.25, 5],
          distance: [0.4, 8],
          intensity: [0, 150],
          gobo: patterns,
          modifier: Object.keys(mods),
          temperature: [2000, 10000],
          kind: Object.keys(types),
          pan: [-180, 180],
          tilt: [-90, 90],
          roll: [-180, 180],
          size: [0.35, 2],
          target: [0, 3],
        },
        old,
      )
    }),
    objects: old
      ? []
      : list(s.objects, 16).map((v) =>
          read(prop('box'), v, {
            ...pos,
            kind: Object.keys(props),
            y: [0, 4],
            w: [0.04, 6],
            d: [0.02, 6],
            h: [0.04, 5],
            shine: [0, 1],
          }),
        ),
    room: read(
      room(),
      old ? { wall: s.backdrop, floor: s.backdrop } : s.room,
      {
        width: [3, 16],
        length: [3, 16],
        height: [2.4, 6],
        ambient: [0, 2],
        style: ['无缝纸', '直角墙', '开放场地'],
      },
      old,
    ),
    camera: read(
      camera(),
      {
        ...cam,
        ...(old && { aim: 1.15 }),
        ratio: cam.ratio === '4:5' ? '2:3' : old ? '3:2' : cam.ratio,
      },
      {
        azimuth: [-180, 180],
        distance: [0.5, 12],
        height: [0.15, 4],
        aim: [0, 3],
        offset: [-2, 2],
        focal: [14, 200],
        sensor: Object.keys(sensors),
        ratio: ratios,
        aperture: [1.2, 22],
        iso: [50, 6400],
        shutter: [1, 8000],
        nd: [0, 10],
        ev: [-5, 5],
        wb: [2000, 10000],
        focus: [0.2, 16],
      },
      old,
    ),
  }
}
export function parseProject(raw: unknown): Project {
  const p = row(raw)
  if (p.version === 1) return { version: 2, name: '旧版布光方案', scene: parseScene(p, true), shots: [] }
  check(p.version === 2)
  return {
    version: 2,
    name: str(p.name),
    scene: parseScene(p.scene),
    shots: list(p.shots, MAX_SHOTS).map((v) => {
      const a = row(v)
      check(
        typeof a.thumb === 'string' &&
          a.thumb.length < 120000 &&
          /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.thumb) &&
          typeof a.star === 'boolean',
      )
      return { label: str(a.label), star: a.star, thumb: a.thumb, scene: parseScene(a.scene) }
    }),
  }
}
