import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aim, lamp, meter, person, project, prop, scaleForHeight, world } from '../src/domain/project.ts'

const key = 'ringo.studio.2'
let instance = 0

// Import a fresh store per page, including its real autosave subscription and pagehide handler.
async function openPage(t, records = new Map()) {
  const writes = []
  const storage = {
    getItem: (k) => records.get(k) ?? null,
    setItem(k, value) {
      writes.push(k)
      records.set(k, value)
    },
  }
  let hide
  const window = {
    setTimeout: (...args) => globalThis.setTimeout(...args),
    addEventListener(event, callback) {
      if (event === 'pagehide') hide = callback
    },
  }
  for (const [name, value] of Object.entries({ window, localStorage: storage })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else delete globalThis[name]
    })
  }
  const module = await import('../src/state/studio.ts?page=' + ++instance)
  return { ...module, get: module.studio.getState, storage, writes, hide }
}

for (const raw of ['{broken', '', '{"version":3,"name":"future-test"}', new Error('read denied')]) {
  test('自动恢复失败后保护原档，包含延时、离页、打开方案和撤销 ' + String(raw), async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const records = new Map([[key, raw instanceof Error ? 'unreadable' : raw]])
    if (raw instanceof Error) records.get = () => { throw raw }
    const before = [...records]
    const { get, writes, hide, persist, notify } = await openPage(t, records)
    assert.equal(get().recovery.raw, raw instanceof Error ? null : raw)
    hide()
    get().edit({ name: '临时编辑' })
    t.mock.timers.tick(400)
    get().load(project())
    get().undo()
    notify('其他通知')
    t.mock.timers.tick(3100)
    assert.ok(get().recovery)
    assert.equal(get().saved, false)
    persist()
    hide()
    assert.deepEqual(writes, [])
    assert.deepEqual([...records], before)
  })
}

test('另存失败仍保护原档，显式另存成功后只保存到新位置并可刷新恢复', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const records = new Map([[key, 'broken']])
  const page = await openPage(t, records)
  const write = page.storage.setItem
  page.storage.setItem = () => { throw Error('quota') }
  page.get().edit({ name: '另存之前的编辑' })
  page.saveSeparateProject()
  assert.ok(page.get().recovery)
  page.storage.setItem = write
  page.hide()
  assert.deepEqual(page.writes, [])
  page.saveSeparateProject()
  assert.equal(page.get().recovery, null)
  assert.equal(page.get().saved, true)
  assert.equal(JSON.parse(records.get(page.writes[0])).name, '另存之前的编辑')
  page.get().edit({ name: '另存之后的编辑' })
  t.mock.timers.tick(400)
  assert.equal(records.get(key), 'broken')
  const reopened = await openPage(t, records)
  assert.equal(reopened.get().p.name, '另存之后的编辑')
  reopened.get().edit({ name: '快速关闭' })
  reopened.hide()
  assert.equal(records.get(key), 'broken')
  assert.equal(JSON.parse(records.get(page.writes[0])).name, '快速关闭')
})

test('正常项目合并延时保存，快速离页立即写入，写入异常后可重试', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const records = new Map([[key, JSON.stringify(project())]])
  const { get, storage, hide, writes } = await openPage(t, records)
  hide()
  get().edit({ name: '第一次编辑' })
  t.mock.timers.tick(399)
  get().edit({ name: '第二次编辑' })
  t.mock.timers.tick(399)
  assert.deepEqual(writes, [])
  t.mock.timers.tick(1)
  assert.equal(JSON.parse(records.get(key)).name, '第二次编辑')
  assert.ok(get().saved)
  get().edit({ name: '立刻离页' })
  hide()
  assert.equal(JSON.parse(records.get(key)).name, '立刻离页')
  t.mock.timers.tick(400)
  assert.deepEqual(writes, [key, key])
  const write = storage.setItem
  storage.setItem = () => { throw Error('quota') }
  get().edit({ name: '重试' })
  t.mock.timers.tick(400)
  assert.equal(get().saved, false)
  assert.equal(JSON.parse(records.get(key)).name, '立刻离页')
  storage.setItem = write
  hide()
  assert.ok(get().saved)
  assert.equal(JSON.parse(records.get(key)).name, '重试')
})

test('另存项目再次损坏时仍能另存，保留每一份原档', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const records = new Map([[key, '坏档一']])
  const first = await openPage(t, records)
  first.saveSeparateProject()
  const secondKey = first.writes[0]
  records.set(secondKey, '坏档二')
  const second = await openPage(t, records)
  assert.equal(second.get().recovery.raw, '坏档二')
  second.reset()
  second.get().edit({ name: '第三份' })
  t.mock.timers.tick(400)
  second.hide()
  assert.deepEqual(second.writes, [])
  second.saveSeparateProject()
  assert.equal(records.get(key), '坏档一')
  assert.equal(records.get(secondKey), '坏档二')
  const reopened = await openPage(t, records)
  assert.equal(reopened.get().p.name, '第三份')
  assert.equal(reopened.get().recovery, null)
})

test('另存前其他页面已占用新位置，不能覆盖已有项目', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const records = new Map([[key, '原档']])
  const page = await openPage(t, records)
  const other = await openPage(t, records)
  other.saveSeparateProject()
  const before = [...records]
  page.saveSeparateProject()
  assert.ok(page.get().recovery)
  page.hide()
  assert.deepEqual([...records], before)
})

test('套用直闪杂志只换灯组，退出独显，可撤销、重做并刷新恢复', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const records = new Map()
  const { studio, get, hide } = await openPage(t, records)
  get().patch('camera', { focal: 50 })
  get().patch('room', { length: 5 })
  get().insert('people', person(2))
  get().insert('objects', prop('wall'))
  const before = get().p.scene
  assert.equal(before.preset, 'classic')
  studio.setState({ solo: before.lights[2].id })
  get().apply('direct-flash')
  const flash = get().p.scene
  assert.equal(flash.lights.length, 1)
  assert.equal(flash.lights[0].kind, 'speed')
  assert.equal(get().sel, flash.lights[0].id)
  assert.equal(get().solo, '')
  assert.deepEqual(flash, { ...before, lights: flash.lights, preset: 'direct-flash' })
  get().undo()
  assert.deepEqual(get().p.scene, before)
  get().undo(true)
  assert.deepEqual(get().p.scene, flash)
  hide()
  const reopened = await openPage(t, records)
  assert.equal(reopened.get().p.scene.preset, 'direct-flash')
  assert.equal(reopened.get().p.scene.lights[0].kind, 'speed')
})

test('修改、增加或移除灯具清空预设，撤销后恢复单灯侧光', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { get } = await openPage(t)
  get().apply('single-side')
  const light = get().p.scene.lights[0]
  assert.equal(light.followFace, true)
  for (const edit of [
    () => get().patch(light.id, { intensity: 5 }),
    () => get().insert('lights', lamp()),
    () => get().remove(light.id),
  ]) {
    edit()
    assert.equal(get().p.scene.preset, '')
    get().undo()
    assert.equal(get().p.scene.preset, 'single-side')
  }
})

test('自动存档迁移主场景和快照的旧比例，编辑前不改写原档', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const p = project()
  p.scene.camera.ratio = '4:5'
  p.shots.push({ label: '旧档', thumb: 'data:image/jpeg;base64,/9j/', star: false, scene: p.scene })
  const records = new Map([[key, JSON.stringify(p)]])
  const { get, hide, writes } = await openPage(t, records)
  assert.equal(get().recovery, null)
  assert.equal(get().p.scene.camera.ratio, '2:3')
  assert.equal(get().p.shots[0].scene.camera.ratio, '2:3')
  hide()
  assert.deepEqual(writes, [])
  get().edit({ name: '迁移后' })
  t.mock.timers.tick(400)
  assert.equal(records.get(key).includes('4:5'), false)
})

test('跟随首位人物移动、撤销重做、重新加载及快照恢复时按场景计算瞄准', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const records = new Map()
  const { get, hide } = await openPage(t, records)
  const scene = () => get().p.scene
  const actor = scene().people[0].id
  const lamp = scene().lights[0]
  get().patch(lamp.id, { followFace: true, target: 1.27 })
  get().patch(actor, { scale: scaleForHeight(1.15) })
  const light = scene().lights[0]
  const low = aim(light, scene())
  const [x, y, z] = world(scene(), light)
  const illumination = meter(light, scene())
  get().move(actor, 2, -3)
  assert.deepEqual(world(scene(), light), [x + 2, y, z - 3])
  assert.deepEqual(aim(light, scene()), low)
  assert.ok(Math.abs(meter(light, scene()) - illumination) < 1e-9)
  get().insert('people', { ...person(3), scale: 1.25 })
  assert.deepEqual(aim(light, scene()), low)
  get().shots([{ label: '跟随', thumb: 'data:image/jpeg;base64,/9j/', star: false, scene: scene() }])
  get().patch(actor, { scale: scaleForHeight(2.21) })
  const high = aim(light, scene())
  assert.ok(high.tilt > low.tilt)
  get().undo()
  assert.deepEqual(aim(light, scene()), low)
  get().undo(true)
  assert.deepEqual(aim(light, scene()), high)
  get().patch(light.id, { followFace: false })
  hide()
  const page = await openPage(t, records)
  const currentAim = () => {
    const s = page.get().p.scene
    return aim(s.lights[0], s)
  }
  assert.equal(currentAim().target, 1.27)
  page.get().edit({ scene: page.get().p.shots[0].scene })
  assert.deepEqual(currentAim(), low)
  page.get().undo()
  assert.equal(currentAim().target, 1.27)
})
