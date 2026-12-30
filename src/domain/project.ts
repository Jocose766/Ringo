import { polar, kelvinToHex } from './optics.ts'
export const mods = {
  octa: '八角柔光箱',
  softbox: '方形柔光箱',
  strip: '条形柔光箱',
  dish: '雷达罩',
  hard: '标准罩',
  snoot: '束光筒',
  umbrella: '柔光伞',
  panel: 'LED 面板',
}
export const types = { flash: '影室闪光灯', speed: '热靴闪光灯', continuous: '常亮灯' }
export const poses = {
  neutral: '自然站立',
  portrait: '侧身人像',
  hips: '双手叉腰',
  stride: '前后跨步',
  bust: '肖像雕塑',
}
export const props = {
  box: '方台',
  stool: '圆凳',
  flag: '遮光板',
  bounce: '反光板',
  ball: '材质球',
  wall: '布景墙',
}
export const ratios = ['3:2', '4:3', '1:1', '2:3', '16:9', '9:16', '2.39:1']
// Landscape dimensions in mm. Keep the nominal 3:2 aspect at the existing APS-C width.
export const sensors = {
  全画幅: { width: 36, height: 24 },
  'APS-C': { width: 23.6, height: 23.6 * 2 / 3 },
  'M4/3': { width: 17.3, height: 13 },
  中画幅: { width: 44, height: 33 },
}
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) => v.toString(16).padStart(2, '0')).join('')
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export const rad = (x: number) => (x * Math.PI) / 180
export const ratio = (s: string) => {
  const [x, y] = s.split(':').map(Number)
  return x / y
}
export const MAX_LIGHTS = 8,
  MAX_SHOTS = 16
export type Modifier = keyof typeof mods
export function lamp(
  name = '新灯具',
  azimuth = 25,
  intensity = 30,
  modifier: Modifier = 'softbox',
  temperature = 5500,
  gel = '#ffffff',
  height = 2.15,
  distance = 1.85,
) {
  return {
    id: uid(),
    name,
    azimuth,
    intensity,
    modifier,
    temperature,
    gel,
    height,
    distance,
    kind: 'flash' as keyof typeof types,
    enabled: true,
    stand: true,
    lock: true,
    pan: 0,
    tilt: 0,
    roll: 0,
    size: 1,
    gobo: '无',
    grid: false,
    target: 1.52,
    followFace: false,
  }
}
export type Light = ReturnType<typeof lamp>
// Use the effective (solo-adjusted) list in both the renderer and the printout.
export function lightingStates(lights: Light[]) {
  let remaining = 4
  return lights.map((light) => {
    const active = light.enabled && light.intensity > 0
    const shadow = active && remaining > 0
    if (shadow) remaining--
    return { light, active, shadow }
  })
}
const classic = {
  id: 'classic',
  name: '经典三点',
  build: () => [
    lamp('主光', -46, 43, 'octa', 4900, '#fff4e5', 2.28, 1.85),
    lamp('补光', 55, 11, 'softbox', 7200, '#c2ddff', 1.8, 2.1),
    lamp('轮廓光', 166, 68, 'strip', 6500, '#a4dbff', 2.03, 1.6),
  ],
} as const
export const recipes = [
  classic,
  {
    id: 'single-side',
    name: '单灯侧光',
    build: () => [
      { ...lamp('主光', -46, 48, 'softbox', 4800, '#ffffff', 2.45, 1.7), followFace: true },
    ],
  },
  {
    id: 'beauty-clamshell',
    name: '杂志美妆',
    build: () => [
      lamp('顶前主光', 0, 38, 'dish', 5600, '#ffffff', 2.6, 1.25),
      lamp('下方补光', 0, 7, 'softbox', 5600, '#ffffff', 0.75, 1.05),
    ],
  },
  {
    id: 'direct-flash',
    name: '直闪杂志',
    build: () => [
      { ...lamp('直闪', -7, 90, 'hard', 5600, '#ffffff', 1.72, 2.05), kind: 'speed' as const },
    ],
  },
  {
    id: 'clean-highkey',
    name: '洁净高调',
    build: () => [
      lamp('左柔光', -30, 39, 'umbrella', 5700),
      lamp('右柔光', 42, 32, 'octa', 5600),
      { ...lamp('背景光', 168, 115, 'softbox', 5800, '#ffffff', 1.5, 2.1), lock: false, pan: 180 },
    ],
  },
  {
    id: 'color-editorial',
    name: '色彩杂志',
    build: () => [
      lamp('主光', -38, 44, 'octa', 5600, '#ffffff', 2.3, 1.7),
      lamp('洋红轮廓光', 128, 16, 'strip', 5600, '#ff2e88', 1.9, 1.6),
      { ...lamp('青蓝背景光', -168, 90, 'softbox', 5600, '#19c8ff', 1.5, 1.5), lock: false, pan: 180 },
    ],
  },
  {
    id: 'back-rim',
    name: '逆光轮廓',
    build: () => [
      lamp('暖逆光', -132, 78, 'octa', 3200, '#ffb458', 2.35, 1.35),
      lamp('冷轮廓光', 126, 52, 'strip', 6800, '#70caff', 1.9, 1.6),
      lamp('面光', 28, 10, 'softbox', 4800, '#ffffff', 1.75, 2.1),
    ],
  },
  {
    id: 'lowkey-split',
    name: '低调分割',
    build: () => [
      { ...lamp('侧主光', 88, 40, 'hard', 5600, '#ffffff', 1.95, 1.55), grid: true },
      lamp('冷轮廓光', -150, 18, 'strip', 6800, '#70caff', 2, 1.6),
    ],
  },
] as const
export type PresetId = (typeof recipes)[number]['id']
// Neutral model from floor to crown, rounded to the nearest centimetre.
// Keep scale in projects and snapshots so existing scenes render unchanged.
const STANDING_HEIGHT_M = 1.77
export const ACTOR_SCALE_LIMITS: [number, number] = [0.65, 1.25]
export const heightMeters = (scale: number) => Math.round(scale * STANDING_HEIGHT_M * 100) / 100
export const scaleForHeight = (meters: number) =>
  clamp(Math.round(meters * 100) / 100 / STANDING_HEIGHT_M, ...ACTOR_SCALE_LIMITS)

export const person = (x = 0) => ({
  id: uid(),
  name: '人物',
  x,
  z: 0,
  yaw: 0,
  turn: -10,
  nod: 0,
  lean: 0,
  pose: 'neutral' as keyof typeof poses,
  skin: '#e0c6ad',
  fabric: '#303845',
  scale: 1,
  texture: false,
  armL: 0,
  armR: 0,
  elbowL: 0,
  elbowR: 0,
  visible: true,
})
export const prop = (kind: keyof typeof props) => ({
  id: uid(),
  name: props[kind],
  kind,
  x: 1,
  z: 0,
  y: 0,
  yaw: kind === 'bounce' ? -55 : 0,
  w: kind === 'wall' ? 2.6 : kind === 'stool' ? 0.42 : 0.9,
  h: kind === 'wall' ? 2.7 : kind === 'flag' || kind === 'bounce' ? 1.85 : 0.52,
  d: ['flag', 'bounce', 'wall'].includes(kind) ? 0.045 : 0.65,
  color: kind === 'flag' ? '#141519' : kind === 'bounce' ? '#ffffff' : '#978679',
  shine: 0.3,
  visible: true,
})
export type Actor = ReturnType<typeof person>
export type Prop = ReturnType<typeof prop>
export const camera = () => ({
  focal: 105,
  distance: 2.16,
  height: 1.58,
  azimuth: 0,
  aim: 1.53,
  offset: 0,
  ratio: '2:3',
  sensor: '全画幅' as keyof typeof sensors,
  aperture: 5.6,
  iso: 100,
  shutter: 125,
  wb: 5500,
  ev: 0,
  nd: 0,
  focus: 2.05,
  dof: false,
  autoFocus: true,
})
export type CameraData = ReturnType<typeof camera>
export const room = () => ({
  width: 8,
  length: 9,
  height: 4,
  wall: '#596573',
  floor: '#676e76',
  ceiling: '#d2d2d2',
  ambient: 0.18,
  style: '无缝纸',
  walls: false,
})
export const scene = () => ({
  camera: camera(),
  room: room(),
  people: [person()],
  lights: classic.build(),
  objects: [] as Prop[],
  preset: classic.id as PresetId | '',
})
export type Scene = ReturnType<typeof scene>
export type Shot = { label: string; thumb: string; star: boolean; scene: Scene }
export const project = () => ({ version: 2, name: '人像布光练习', scene: scene(), shots: [] as Shot[] })
export type Project = ReturnType<typeof project>
export const anchor = (s: Scene) => s.people[0]
export function world(s: Scene, o: Light | CameraData) {
  const [x, y, z] = polar(o.azimuth, o.distance, o.height)
  return [x + anchor(s).x, y, z + anchor(s).z] as const
}
export function lens(c: CameraData) {
  const a = ratio(c.ratio),
    sensor = sensors[c.sensor],
    w = a < 1 ? sensor.height : sensor.width,
    h = a < 1 ? sensor.width : sensor.height,
    height = Math.min(h, w / a),
    width = Math.min(w, h * a)
  return { a, width, height, fov: (2 * Math.atan(height / (2 * c.focal)) * 180) / Math.PI }
}
// Top-down projection of the horizontal frame at the camera's aim point.
export function frameAtTarget(s: Scene) {
  const c = s.camera,
    [x, y, z] = world(s, c),
    tx = anchor(s).x + c.offset,
    tz = anchor(s).z,
    dx = tx - x,
    dz = tz - z,
    distance = Math.hypot(dx, dz, c.aim - y),
    half = (distance * lens(c).width) / (2 * c.focal),
    bearing = Math.atan2(-dx, -dz),
    right = Math.cos(bearing) * half,
    back = -Math.sin(bearing) * half
  return { left: [tx - right, tz - back], right: [tx + right, tz + back], bearing: bearing * 180 / Math.PI }
}
export function exposure(c: CameraData, constant: boolean) {
  return (((5.6 / c.aperture) ** 2 * c.iso) / 100) * 2 ** (c.ev - c.nd) * (constant ? 125 / c.shutter : 1)
}
export const faceHeight = (s: Scene) => 1.64 * anchor(s).scale
export function aim(l: Light, s: Scene) {
  const target = l.lock && l.followFace ? faceHeight(s) : l.target,
    pan = l.azimuth + 180 + (l.lock ? 0 : l.pan),
    tilt = l.lock ? (Math.atan2(target - l.height, l.distance) * 180) / Math.PI : l.tilt,
    a = rad(pan),
    b = rad(tilt)
  return {
    target, pan, tilt,
    direction: [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)] as const,
  }
}
export function angle(deg: number) {
  return ((deg + 540) % 360) - 180
}
export function modifierSize(l: Light) {
  const w =
    {
      octa: 0.94,
      softbox: 0.76,
      strip: 0.32,
      hard: 0.21,
      dish: 0.54,
      snoot: 0.12,
      panel: 0.8,
      umbrella: 1.04,
    }[l.modifier] * l.size
  return [w, l.modifier === 'strip' ? 1.1 * l.size : l.modifier === 'panel' ? w * 0.65 : w]
}

export const patterns = ['无', '百叶窗', '窗格', '圆点', '窄缝']
export function beam(l: Light, c: CameraData) {
  const spread = {
    octa: 0.91,
    softbox: 0.86,
    strip: 0.66,
    hard: 0.5,
    dish: 0.61,
    snoot: 0.175,
    panel: 0.94,
    umbrella: 1.12,
  }[l.modifier]
  const power =
    l.intensity * exposure(c, l.kind === 'continuous') * (l.kind === 'speed' ? 0.48 : 1) * (l.grid ? 0.76 : 1)
  return {
    intensity: power * 0.29,
    angle: spread * (l.grid ? 0.61 : 1),
    penumbra: Math.min(0.96, modifierSize(l)[0] * 0.7 + 0.24),
  }
}
// Relative direct illumination on a virtual probe facing each emitter.
export function meter(l: Light, s: Scene) {
  const { intensity, angle, penumbra } = beam(l, s.camera)
  const [x, y, z] = world(s, l),
    dx = anchor(s).x - x,
    dy = faceHeight(s) - y,
    dz = anchor(s).z - z,
    d = Math.hypot(dx, dy, dz),
    [vx, vy, vz] = aim(l, s).direction
  const cosine = (dx * vx + dy * vy + dz * vz) / d
  const t = clamp((cosine - Math.cos(angle)) / (Math.cos(angle * (1 - penumbra)) - Math.cos(angle)), 0, 1)
  const linear = (hex: string, i: number) => {
    const channel = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  }
  const luminance = [0.2126, 0.7152, 0.0722].reduce(
    (sum, k, i) => sum + k * linear(kelvinToHex(l.temperature), i) * linear(l.gel, i),
    0,
  )
  return l.enabled ? (intensity * t * t * (3 - 2 * t) * luminance) / (d * d) : 0
}
