import { create } from 'zustand'
import {
  project,
  recipes,
  uid,
  angle,
  clamp,
  anchor,
  type Scene,
  type Project,
  type Shot,
} from '../domain/project'
import { parseProject } from '../domain/io'
export type View = 'orbit' | 'top' | 'camera'
export const key = 'ringo.studio.2'
let warn = ''
function restore() {
  try {
    const data = localStorage.getItem(key)
    if (data) return parseProject(JSON.parse(data))
  } catch {
    warn = '未能恢复上次工作区，请手动打开方案'
  }
  return project()
}
const initial = restore()
const first = (s: Scene) => s.lights[0]?.id || 'camera'
type Entry = { p: Project; sel: string }
type State = {
  p: Project
  sel: string
  solo: string
  view: View
  grid: boolean
  quality: '省电' | '标准' | '精细'
  guides: boolean
  ready: boolean
  notice: string
  saved: boolean
  prev: Entry[]
  next: Entry[]
  edit: (p: Partial<Project>, group?: string) => void
  patch: (id: string, values: object, group?: string) => void
  load: (p: Project) => void
  undo: (redo?: boolean) => void
  select: (id: string) => void
  move: (id: string, x: number, z: number) => void
  insert: (key: 'lights' | 'objects' | 'people', item: Scene['lights' | 'objects' | 'people'][number]) => void
  remove: (id: string) => void
  apply: (index: number) => void
  shots: (shots: Shot[]) => void
}
let last = '',
  time = 0,
  timer = 0
export const studio = create<State>((set, get) => ({
  p: initial,
  sel: first(initial.scene),
  solo: '',
  view: 'orbit',
  grid: true,
  quality: '标准',
  guides: false,
  ready: false,
  notice: warn,
  saved: !warn,
  prev: [],
  next: [],
  edit: (delta, group = '') => {
    const { p, prev } = get(),
      now = Date.now(),
      join = group && last === group && now - time < 600
    set({
      p: { ...p, ...delta },
      prev: join ? prev : [...prev.slice(-59), { p, sel: get().sel }],
      next: [],
      saved: false,
    })
    time = now
    last = group
  },
  patch: (id, values, group) => {
    const {
      p: { scene: s },
      edit,
    } = get()
    const update = <T extends { id: string }>(arr: T[]) =>
      arr.map((o) => (o.id === id ? { ...o, ...values } : o))
    const delta =
      id === 'camera'
        ? { camera: { ...s.camera, ...values } }
        : id === 'room'
          ? { room: { ...s.room, ...values } }
          : s.lights.some((o) => o.id === id)
            ? { lights: update(s.lights), preset: -1 }
            : s.people.some((o) => o.id === id)
              ? { people: update(s.people) }
              : { objects: update(s.objects) }
    edit({ scene: { ...s, ...delta } }, group)
  },
  load: (p) => {
    get().edit(p)
    set({ sel: first(p.scene), solo: '' })
  },
  undo: (redo = false) => {
    const { prev, next, p, sel } = get(),
      target = (redo ? next : prev).at(-1)
    if (!target) return

    last = ''
    set({
      ...target,
      prev: redo ? [...prev, { p, sel }] : prev.slice(0, -1),
      next: redo ? next.slice(0, -1) : [...next, { p, sel }],
      solo: '',
      saved: false,
    })
  },
  select: (sel) => set({ sel }),
  move: (id, x, z) => {
    const {
        patch,
        p: { scene: s },
      } = get(),
      a = anchor(s)
    const round = (n: number) => Math.round(n * 100) / 100
    const relative = id === 'camera' || s.lights.some((l) => l.id === id)
    patch(
      id,
      relative
        ? {
            azimuth: angle(Math.round((Math.atan2(x - a.x, z - a.z) * 180) / Math.PI)),
            distance: clamp(
              round(Math.hypot(x - a.x, z - a.z)),
              id === 'camera' ? 0.5 : 0.4,
              id === 'camera' ? 12 : 8,
            ),
          }
        : { x: clamp(round(x), -6, 6), z: clamp(round(z), -6, 6) },
      id + 'drag',
    )
  },
  insert: (key, item) => {
    const {
      p: { scene: s },
      edit,
    } = get()
    const next = { ...item, id: uid() }
    edit({ scene: { ...s, [key]: [...s[key], next], preset: key === 'lights' ? -1 : s.preset } })
    set({ sel: next.id, solo: '' })
  },
  remove: (id) => {
    const {
      p: { scene: s },
      edit,
    } = get()
    if (id === anchor(s).id || id === 'camera' || id === 'room') return
    const keep = (o: { id: string }) => o.id !== id
    const newer = {
      ...s,
      lights: s.lights.filter(keep),
      people: s.people.filter(keep),
      objects: s.objects.filter(keep),
      preset: s.lights.some((o) => o.id === id) ? -1 : s.preset,
    }
    edit({ scene: newer })
    set({ sel: first(newer), solo: '' })
  },
  apply: (index) => {
    const {
        p: { scene: s },
        edit,
      } = get(),
      lights = recipes[index].build()
    edit({ scene: { ...s, lights, preset: index } })
    set({ sel: lights[0].id, solo: '' })
  },
  shots: (shots) => get().edit({ shots }),
}))
export function effective(s: Scene, solo: string) {
  return solo ? { ...s, lights: s.lights.map((l) => ({ ...l, enabled: l.id === solo })) } : s
}
export function notify(notice: string) {
  clearTimeout(timer)
  studio.setState({ notice })
  timer = window.setTimeout(() => studio.setState({ notice: '' }), 3000)
}
export function reset() {
  studio.getState().load(project())
}
export function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(studio.getState().p))
    studio.setState({ saved: true })
  } catch {
    studio.setState({ saved: false })
    notify('自动保存不可用，请手动保存方案')
  }
}
let pending = 0
studio.subscribe((s, old) => {
  if (s.p !== old.p) {
    clearTimeout(pending)
    pending = window.setTimeout(persist, 400)
  }
})
window.addEventListener('pagehide', () => {
  if (!studio.getState().saved) persist()
})
