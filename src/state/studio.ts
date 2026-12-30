import { create } from 'zustand'
import {
  project,
  recipes,
  uid,
  angle,
  clamp,
  anchor,
  type PresetId,
  type Scene,
  type Project,
  type Shot,
} from '../domain/project.ts'
import { parseProject } from '../domain/io.ts'
export type View = 'orbit' | 'top' | 'camera'
export const key = 'ringo.studio.2'
const storageKey = (slot: number) => (slot === 0 ? key : key + '.new' + (slot === 1 ? '' : slot))
let activeSlot = 0
type Recovery = { raw: string | null }
function restore() {
  let raw: string | null = null
  try {
    // A new slot is created only after explicit recovery. Earlier slots stay untouched.
    while (true) {
      const next = localStorage.getItem(storageKey(activeSlot + 1))
      if (next === null) break
      activeSlot++
      raw = next
    }
    if (!activeSlot) raw = localStorage.getItem(key)
  } catch {
    return { p: project(), recovery: { raw: null } }
  }
  try {
    return { p: raw === null ? project() : parseProject(JSON.parse(raw)), recovery: null }
  } catch {
    return { p: project(), recovery: { raw } }
  }
}
const { p: initial, recovery } = restore()
const first = (s: Scene) => s.lights[0]?.id || 'camera'
type Entry = { p: Project; sel: string }
type State = {
  p: Project
  sel: string
  solo: string
  view: View
  grid: boolean
  guides: boolean
  ready: boolean
  notice: string
  recovery: Recovery | null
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
  apply: (id: PresetId) => void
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
  guides: false,
  ready: false,
  notice: '',
  recovery,
  saved: !recovery,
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
    const delta: Partial<Scene> =
      id === 'camera'
        ? { camera: { ...s.camera, ...values } }
        : id === 'room'
          ? { room: { ...s.room, ...values } }
          : s.lights.some((o) => o.id === id)
            ? { lights: update(s.lights), preset: '' }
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
    edit({ scene: { ...s, [key]: [...s[key], next], preset: key === 'lights' ? '' : s.preset } })
    set({ sel: next.id, solo: '' })
  },
  remove: (id) => {
    const {
      p: { scene: s },
      edit,
    } = get()
    if (id === anchor(s).id || id === 'camera' || id === 'room') return
    const keep = (o: { id: string }) => o.id !== id
    const newer: Scene = {
      ...s,
      lights: s.lights.filter(keep),
      people: s.people.filter(keep),
      objects: s.objects.filter(keep),
      preset: s.lights.some((o) => o.id === id) ? '' : s.preset,
    }
    edit({ scene: newer })
    set({ sel: first(newer), solo: '' })
  },
  apply: (id) => {
    const {
        p: { scene: s },
        edit,
      } = get(),
      lights = recipes.find((r) => r.id === id)!.build()
    edit({ scene: { ...s, lights, preset: id } })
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
export function saveSeparateProject() {
  const { p, recovery } = studio.getState()
  if (!recovery) return
  try {
    const separateKey = storageKey(activeSlot + 1)
    if (localStorage.getItem(separateKey) !== null) {
      notify('另存位置已有项目，请下载当前方案')
      return
    }
    localStorage.setItem(separateKey, JSON.stringify(p))
    activeSlot++
    studio.setState({ recovery: null, saved: true })
    notify('已另存新项目并启用自动保存，原存档未改动')
  } catch {
    notify('无法另存到浏览器，请下载当前方案')
  }
}
let pending = 0
export function persist() {
  clearTimeout(pending)
  const { p, recovery, saved } = studio.getState()
  if (recovery || saved) return
  try {
    localStorage.setItem(storageKey(activeSlot), JSON.stringify(p))
    studio.setState({ saved: true })
  } catch {
    studio.setState({ saved: false })
    notify('自动保存不可用，请手动保存方案')
  }
}
studio.subscribe((s, old) => {
  if (s.p !== old.p && !s.recovery) {
    clearTimeout(pending)
    pending = window.setTimeout(persist, 400)
  }
})
window.addEventListener('pagehide', persist)
