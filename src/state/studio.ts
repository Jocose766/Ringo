import { create } from 'zustand'

export type Modifier = 'hard' | 'softbox' | 'strip' | 'dish'
export type View = 'orbit' | 'camera' | 'top'
export type Pose = 'neutral' | 'portrait'
export type Light = { id: string; name: string; enabled: boolean; azimuth: number; distance: number; height: number; intensity: number; temperature: number; modifier: Modifier }
export type CameraSettings = { focal: number; distance: number; height: number; azimuth: number }
export type Project = { version: 1; lights: Light[]; camera: CameraSettings; backdrop: string; pose: Pose }
export const MAX_LIGHTS = 6
export const modifierLabels: Record<Modifier, string> = { hard: '硬光', softbox: '柔光箱', strip: '条形柔光箱', dish: '雷达罩' }
export const modifiers = Object.keys(modifierLabels) as Modifier[]
export const defaultLight = (name: string, azimuth: number, intensity: number): Light => ({ id: crypto.randomUUID(), name, enabled: true, azimuth, distance: 2.5, height: 2.4, intensity, temperature: 5600, modifier: 'softbox' })
export function preset(name: 'three' | 'rembrandt' | 'butterfly'): Light[] {
  if (name === 'rembrandt') return [{ ...defaultLight('主光', 45, 45), height: 2.8 }]
  if (name === 'butterfly') return [{ ...defaultLight('蝴蝶光', 0, 45), height: 3 }]
  return [defaultLight('主光', 45, 45), { ...defaultLight('补光', -45, 16), height: 1.9 }, { ...defaultLight('轮廓光', 150, 32), modifier: 'strip' }]
}
export const defaultProject = (): Project => ({ version: 1, lights: preset('three'), camera: { focal: 50, distance: 4, height: 1.6, azimuth: 0 }, backdrop: '#b9b9b9', pose: 'neutral' })
const record = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('无效的项目数据')
  return v as Record<string, unknown>
}
const num = (v: unknown, min: number, max: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('参数不是有效数字')
  return Math.max(min, Math.min(max, v))
}
export function parseProject(value: unknown): Project {
  const p = record(value)
  if (p.version !== 1 || !Array.isArray(p.lights) || p.lights.length > MAX_LIGHTS) throw new Error('不支持的项目版本或灯具数量')
  const lights = p.lights.map((raw): Light => {
    const l = record(raw)
    if (typeof l.name !== 'string' || typeof l.enabled !== 'boolean' || !modifiers.includes(l.modifier as Modifier)) throw new Error('无效的灯具')
    return { id: crypto.randomUUID(), name: l.name.slice(0, 40), enabled: l.enabled, azimuth: num(l.azimuth, -180, 180), distance: num(l.distance, .6, 6), height: num(l.height, .4, 4), intensity: num(l.intensity, 0, 150), temperature: num(l.temperature, 2700, 8500), modifier: l.modifier as Modifier }
  })
  const c = record(p.camera)
  if (typeof p.backdrop !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.backdrop) || (p.pose !== 'neutral' && p.pose !== 'portrait')) throw new Error('无效的场景设置')
  return { version: 1, lights, camera: { focal: num(c.focal, 24, 135), distance: num(c.distance, 1.5, 8), height: num(c.height, .5, 3), azimuth: num(c.azimuth, -180, 180) }, backdrop: p.backdrop, pose: p.pose }
}
type StudioState = { project: Project; selected: string | null; view: View; select: (id: string | null) => void; setView: (v: View) => void; updateLight: (id: string, patch: Partial<Light>) => void; addLight: () => void; removeLight: (id: string) => void; setCamera: (patch: Partial<CameraSettings>) => void; setBackdrop: (v: string) => void; setPose: (p: Pose) => void; load: (p: Project) => void }
const initial = defaultProject()
export const useStudioStore = create<StudioState>(set => ({
  project: initial, selected: initial.lights[0].id, view: 'orbit',
  select: selected => set({ selected }), setView: view => set({ view }),
  updateLight: (id, patch) => set(s => ({ project: { ...s.project, lights: s.project.lights.map(l => l.id === id ? { ...l, ...patch } : l) } })),
  addLight: () => set(s => {
    if (s.project.lights.length >= MAX_LIGHTS) return s
    const light = defaultLight('灯具 ' + (s.project.lights.length + 1), 0, 30)
    return { project: { ...s.project, lights: [...s.project.lights, light] }, selected: light.id }
  }),
  removeLight: id => set(s => {
    const lights = s.project.lights.filter(l => l.id !== id)
    return { project: { ...s.project, lights }, selected: s.selected === id ? lights[0]?.id ?? null : s.selected }
  }),
  setCamera: patch => set(s => ({ project: { ...s.project, camera: { ...s.project.camera, ...patch } } })),
  setBackdrop: backdrop => set(s => ({ project: { ...s.project, backdrop } })),
  setPose: pose => set(s => ({ project: { ...s.project, pose } })),
  load: project => set({ project, selected: project.lights[0]?.id ?? null }),
}))
