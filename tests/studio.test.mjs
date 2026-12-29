import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseProject } from '../src/domain/io.ts'
import {
  lamp, project, exposure, world, lens, aim, prop, recipes, heightMeters, scaleForHeight,
  ratios, sensors, frameAtTarget, meter, lightingStates, ACTOR_SCALE_LIMITS, MAX_LIGHTS,
} from '../src/domain/project.ts'
function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)
}
test('人物身高按米调整，旧工程和快照保留原始缩放值', () => {
  const p = project()
  assert.equal(heightMeters(p.scene.people[0].scale), 1.77)
  for (let cm = 115; cm <= 221; cm++) {
    assert.equal(heightMeters(scaleForHeight(cm / 100)), cm / 100)
  }
  const saved = project().scene
  saved.people[0].scale = 0.9
  p.shots.push({ label: '旧快照', thumb: 'data:image/jpeg;base64,/9j/', star: false, scene: saved })
  p.scene.people[0].scale = scaleForHeight(1.75)
  const restored = parseProject(JSON.parse(JSON.stringify(p)))
  assert.equal(heightMeters(restored.scene.people[0].scale), 1.75)
  assert.equal(restored.shots[0].scene.people[0].scale, 0.9)
  assert.equal(heightMeters(restored.shots[0].scene.people[0].scale), 1.59)
})
test('旧版布光文件迁移', () => {
  const p = parseProject({
    version: 1,
    lights: [
      {
        id: '1',
        name: '主光',
        azimuth: 60,
        intensity: 42,
        temperature: 4600,
        height: 2,
        distance: 3,
        modifier: 'hard',
        enabled: true,
      },
    ],
    camera: { focal: 50, height: 1.5, azimuth: 0, distance: 4 },
    pose: 'portrait',
    backdrop: '#8a8a8a',
  })
  assert.equal(p.scene.camera.ratio, '3:2')
  assert.equal(p.scene.people[0].pose, 'portrait')
  assert.equal(p.scene.lights[0].temperature, 4600)
  assert.equal(p.scene.room.wall, '#8a8a8a')
})
test('快照和道具往返，每个灯位拥有独立 ID', () => {
  const p = project()
  p.scene.objects.push(prop('flag'))
  for (const [preset, r] of recipes.entries())
    p.shots.push({
      label: r.name,
      thumb: 'data:image/jpeg;base64,/9j/',
      star: true,
      scene: { ...p.scene, preset, lights: r.build() },
    })
  const parsed = parseProject(JSON.parse(JSON.stringify(p)))
  const withoutIds = (o) => JSON.stringify(o, (k, v) => (k === 'id' ? null : v))
  assert.deepEqual(JSON.parse(withoutIds(parsed)), JSON.parse(withoutIds(p)))
  assert.notEqual(parsed.scene.lights[0].id, p.scene.lights[0].id)
})
test('原八套顺序不变，第九套 Loop 为跟随面部的单灯，未知编号不高亮', () => {
  assert.deepEqual(recipes.map((r) => r.name), [
    '经典三点', '伦勃朗光', '蝴蝶光', '双色霓虹', '分割光', '金色逆光', '高调柔光', '双侧轮廓', '单灯 Loop',
  ])
  assert.equal(MAX_LIGHTS, 8)
  const p = project()
  Object.assign(p.scene, { preset: 8, lights: recipes[8].build() })
  const s = parseProject(p).scene
  assert.equal(s.preset, 8)
  assert.equal(s.lights.length, 1)
  const [l] = s.lights
  assert.equal(l.modifier, 'softbox')
  assert.ok(l.azimuth >= -45 && l.azimuth <= -30)
  assert.ok(l.lock && l.followFace && aim(l, s).tilt < 0)
  for (const scale of ACTOR_SCALE_LIMITS) {
    s.people[0].scale = scale
    close(aim(l, s).target, 1.64 * scale)
    assert.ok(meter(l, s) > 0)
  }
  for (const preset of [9, 500, -2, 0.5, null, '8']) {
    p.scene.preset = preset
    p.shots = [{ label: '自定', thumb: 'data:image/jpeg;base64,/9j/', star: false, scene: p.scene }]
    const parsed = parseProject(p)
    assert.equal(parsed.scene.preset, -1)
    assert.equal(parsed.shots[0].scene.preset, -1)
    assert.equal(parsed.scene.lights[0].azimuth, l.azimuth)
  }
})
test('前四盏有效灯计算阴影，关灯或功率归零时名额顺延', () => {
  const lights = Array.from({ length: MAX_LIGHTS }, () => lamp())
  const shadowFlags = () => lightingStates(lights).map((state) => state.shadow)
  assert.deepEqual(shadowFlags(), [true, true, true, true, false, false, false, false])
  lights[0].enabled = false
  lights[2].intensity = 0
  assert.deepEqual(shadowFlags(), [false, true, false, true, true, true, false, false])
  assert.deepEqual(lightingStates(lights).map((state) => state.active),
    [false, true, false, true, true, true, true, true])
})
test('拒绝非法项目、非有限值、超限数量和不安全的图片引用', () => {
  for (const mutate of [
    (p) => p.scene.lights.push(...Array.from({ length: 9 }, () => lamp())),
    (p) => (p.scene.people = []),
    (p) => (p.scene.camera.ratio = '0:0'),
    (p) => (p.scene.lights[0].followFace = 'false'),
    (p) => (p.scene.room.ambient = Infinity),
    (p) => (p.scene.lights[0].gel = 'red'),
    (p) => (p.shots = [{ thumb: 'https://example.org', scene: p.scene }]),
    (p) => (p.scene.camera.iso = null),
    (p) => (p.version = 99),
  ]) {
    const p = project()
    mutate(p)
    assert.throws(() => parseProject(p))
  }
})
test('恒定光和闪光采用不同的快门响应', () => {
  const c = project().scene.camera
  assert.equal(exposure(c, true), 1)
  c.shutter = 250
  assert.equal(exposure(c, true), 0.5)
  assert.equal(exposure(c, false), 1)
  c.iso = 200
  c.nd = 1
  assert.equal(exposure(c, false), 1)
  c.aperture = 2.8
  assert.equal(exposure(c, false), 4)
})
test('全画幅视角、锚点偏移与独立瞄准', () => {
  const s = project().scene
  const c = s.camera
  c.ratio = '3:2'
  c.focal = 50
  assert.equal(lens(c).height, 24)
  s.people[0].x = 2
  const l = lamp('灯', 90)
  l.distance = 2
  assert.equal(world(s, l)[0], 4)
  assert.ok(aim(l, s).tilt < 0)
  l.lock = false
  l.tilt = 27
  assert.equal(aim(l, s).tilt, 27)
})
test('参考点的相对直射量随距离平方衰减，偏离光束则为零', () => {
  const s = project().scene,
    l = lamp()
  l.height = l.target = 1.64
  l.distance = 1
  const value = meter(l, s)
  l.distance = 2
  assert.ok(Math.abs(meter(l, s) * 4 - value) < 1e-6)
  l.lock = false
  l.pan = 180
  assert.equal(meter(l, s), 0)
})

test('新项目与旧 4:5 方案、快照均为 2:3，旧灯保留固定高度', () => {
  const p = project()
  assert.equal(p.scene.camera.ratio, '2:3')
  assert.deepEqual(ratios, ['3:2', '4:3', '1:1', '2:3', '16:9', '9:16', '2.39:1'])
  p.scene.camera.ratio = '4:5'
  p.scene.lights[0].target = 1.33
  for (const light of p.scene.lights) delete light.followFace
  p.shots.push({ label: '旧照', thumb: 'data:image/jpeg;base64,/9j/', star: true, scene: p.scene })
  const parsed = parseProject(JSON.parse(JSON.stringify(p)))
  for (const s of [parsed.scene, parsed.shots[0].scene]) {
    assert.equal(s.camera.ratio, '2:3')
    assert.equal(s.lights[0].followFace, false)
    s.people[0].scale = 1.2
    assert.equal(aim(s.lights[0], s).target, 1.33)
  }
  assert.equal(p.scene.camera.ratio, '4:5')
})

const dimensions = { 全画幅: [36, 24], 'APS-C': [23.6, 23.6 / 1.5], 'M4/3': [17.3, 13], 中画幅: [44, 33] }
for (const sensor of Object.keys(sensors)) {
  for (const ratio of ratios) {
    test(`${sensor} · ${ratio} 取最大内接画幅，视角使用裁后高度`, () => {
      const c = { ...project().scene.camera, focal: 50, sensor, ratio }
      const [x, y] = ratio.split(':').map(Number)
      const [w, h] = x < y ? [...dimensions[sensor]].reverse() : dimensions[sensor]
      const { width, height, fov, a } = lens(c)
      close(a, x / y)
      close(width / height, a)
      assert.ok(width <= w + 1e-9 && height <= h + 1e-9)
      close(Math.max(width / w, height / h), 1)
      close(Math.tan(fov * Math.PI / 360) * 2 * c.focal, height)
    })
  }
}

test('灯位图取景范围随画幅、焦距、机位方向、俯仰及横向偏移变化', () => {
  const s = project().scene
  Object.assign(s.camera, { focal: 50, distance: 4, height: 1, aim: 1 })
  close(frameAtTarget(s).right[0], 4 * 12 / 50)
  s.camera.ratio = '1:1'
  close(frameAtTarget(s).right[0], 4 * 12 / 50)
  Object.assign(s.camera, { ratio: '3:2', focal: 100, azimuth: 90, offset: 1, height: 2 })
  Object.assign(s.people[0], { x: 2, z: -1 })
  const { left, right } = frameAtTarget(s)
  close(left[0], 3)
  close(right[0], 3)
  close(left[1], -1 + Math.sqrt(10) * 18 / 100)
  close(right[1], -1 - Math.sqrt(10) * 18 / 100)
})

test('灯位图在正面、90° 和偏移机位保持视轴垂直于画幅，24 mm 比 105 mm 更宽', () => {
  const s = project().scene
  Object.assign(s.people[0], { x: 1, z: -2 })
  for (const [azimuth, offset] of [[0, 0], [90, 0], [-90, 0], [38, -1], [0, 1]]) {
    Object.assign(s.camera, { azimuth, offset })
    const [x, , z] = world(s, s.camera)
    const dx = 1 + offset - x, dz = -2 - z
    const widths = [24, 105].map((focal) => {
      s.camera.focal = focal
      const { left, right, bearing } = frameAtTarget(s)
      const w = right[0] - left[0], d = right[1] - left[1]
      close(dx * w + dz * d, 0)
      assert.ok(Math.abs(dx * d - dz * w) > 0.01)
      close(bearing, Math.atan2(-dx, -dz) * 180 / Math.PI)
      return Math.hypot(w, d)
    })
    close(widths[0] / widths[1], 105 / 24)
  }
})

test('身高两端的面部跟随光轴与测光一致，关掉跟随后恢复手动高度', () => {
  const s = project().scene
  const l = lamp('窄束', -55, 40, 'snoot')
  l.distance = 1
  l.height = 1.52
  for (const scale of ACTOR_SCALE_LIMITS) {
    s.people[0].scale = scale
    const y = 1.64 * scale
    assert.equal(aim(l, s).tilt, 0)
    assert.equal(meter(l, s), 0)
    l.followFace = true
    const { direction, target } = aim(l, s)
    const distance = Math.hypot(l.distance, y - l.height)
    close(target, y)
    const hit = world(s, l).map((v, i) => v + direction[i] * distance)
    close(hit[0], 0)
    close(hit[1], y)
    close(hit[2], 0)
    assert.ok(meter(l, s) > 0)
    close(meter(l, s), meter({ ...l, followFace: false, target: y }, s))
    l.followFace = false
    assert.equal(aim(l, s).target, 1.52)
  }
})

test('未锁定的背景光保持水平偏转和俯仰，不随人物身高改变', () => {
  const s = project().scene
  const bg = recipes[6].build()[2]
  assert.equal(bg.lock, false)
  const before = aim(bg, s)
  bg.followFace = true
  s.people[0].scale = 0.65
  assert.deepEqual(aim(bg, s), before)
  assert.equal(meter(bg, s), 0)
})
