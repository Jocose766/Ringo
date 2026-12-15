import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { studio, effective } from '../state/studio'
import { anchor, beam, clamp, exposure, lens, modifierSize, world, type Scene } from '../domain/project'
import { kelvinToHex } from '../domain/optics'
import {
  assets,
  pattern,
  floorGrid,
  at,
  group,
  fixture,
  cameraRig,
  lightColor,
  vector,
  roomMesh,
  model,
  furniture,
  release,
} from './geometry'

const post = new T.ShaderMaterial({
  uniforms: {
    image: { value: null },
    depth: { value: null },
    wb: { value: new T.Vector3() },
    focus: { value: 2 },
    blur: { value: 0 },
    aspect: { value: 1 },
  },
  vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `
 varying vec2 v;
 uniform sampler2D image,depth;
 uniform float focus,blur,aspect;
 uniform vec3 wb;
 float dist(vec2 p){return 1.5/(30.-texture2D(depth,p).x*29.95);}
 void main(){
  float z=dist(v);
  vec3 c=texture2D(image,v).rgb;
  if(blur>0.){
    float r=min(.019,blur*abs(1.-focus/z));
    float n=1.;
    for(int i=1;i<=20;i++){
      float k=float(i),a=k*2.39996;
      vec2 q=v+vec2(cos(a)/aspect,sin(a))*sqrt(k/20.)*r;
      float weight=smoothstep(-.16,0.,dist(q)-min(z,focus));
      c+=texture2D(image,q).rgb*weight;n+=weight;
    }
    c/=n;
  }
  c=max(vec3(0.),c*wb);
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`,
})
function canvas2d(canvas: HTMLCanvasElement) {
  return canvas.getContext('2d', { willReadFrequently: true })!
}
function histogram(canvas: HTMLCanvasElement, src: HTMLCanvasElement) {
  const ctx = canvas2d(canvas),
    w = (canvas.width = 128),
    h = (canvas.height = 38)
  ctx.drawImage(src, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h).data
  ctx.clearRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'lighter'
  for (let ch = 0; ch < 3; ch++) {
    const bins = new Array(w).fill(0)
    for (let i = ch; i < data.length; i += 4) bins[data[i] >> 1]++
    ctx.fillStyle = ['#cc5146', '#56a675', '#467cc4'][ch]
    for (let x = 0; x < w; x++) ctx.fillRect(x, h, 1, -Math.sqrt(bins[x]) * 2.45)
  }
  ctx.globalCompositeOperation = 'source-over'
}
export type Engine = ReturnType<typeof createEngine>
export { assets }
export function createEngine(main: HTMLCanvasElement, live: HTMLCanvasElement, hist: HTMLCanvasElement) {
  const gl = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' })
  gl.shadowMap.enabled = true
  gl.shadowMap.autoUpdate = false
  gl.shadowMap.type = T.PCFShadowMap
  gl.toneMapping = T.ACESFilmicToneMapping
  const target = new T.WebGLRenderTarget(8, 8, {
    type: gl.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(8, 8),
  })
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), post)
  screen.add(quad)
  const space = new T.Scene(),
    cam = new T.PerspectiveCamera(40, 1, 0.05, 30),
    editor = new T.PerspectiveCamera(40, 1, 0.05, 60)
  const top = new T.OrthographicCamera(-5, 5, 5, -5, 0.01, 45)
  top.position.set(0, 18, 0.001)
  top.lookAt(0, 0, 0)
  const controls = new OrbitControls(editor, main)
  controls.minDistance = 1
  controls.maxDistance = 20
  controls.maxPolarAngle = Math.PI * 0.49
  function home() {
    editor.position.set(1.95, 3.8, 6.35)
    controls.target.set(0, 0.92, 0.35)
    controls.update()
  }
  home()
  controls.saveState()
  let items = new T.Group(),
    tools = new T.Group(),
    grid = new T.Group()
  const fill = new T.HemisphereLight(0xeff5ff, 0xded1c7, 1.2)
  space.add(fill)
  let current: Scene,
    dirty = true,
    renderPhoto = true,
    frame = 0
  const resize = (w: number, h: number) => {
    const canvas = gl.domElement
    if (canvas.width < w || canvas.height < h)
      gl.setSize(Math.max(w, canvas.width), Math.max(h, canvas.height), false)
    gl.setViewport(0, 0, w, h)
  }
  function copy(out: HTMLCanvasElement, w: number, h: number) {
    if (out.width !== w) out.width = w
    if (out.height !== h) out.height = h
    canvas2d(out).drawImage(gl.domElement, 0, gl.domElement.height - h, w, h, 0, 0, w, h)
  }
  // Keep static geometry and compiled materials while dragging a light.
  const cached = new Map<object, T.Group>()
  const recycle: T.Group[] = []
  function rebuild() {
    gl.shadowMap.needsUpdate = true
    for (const old of [items, tools, grid]) {
      space.remove(old)
      recycle.push(old)
    }
    const st = studio.getState(),
      s = effective(st.p.scene, st.solo)
    current = s
    items = group(space)
    tools = group(space)
    grid = group(space)
    const retained = new Set<object>()
    function reuse(key: object, parent: T.Group, build: (g: T.Group) => void) {
      retained.add(key)
      const existing = cached.get(key)
      if (existing) {
        parent.add(existing)
        return
      }
      const next = group(parent)
      build(next)
      cached.set(key, next)
    }
    reuse(s.room, items, (g) => roomMesh(g, s))
    for (const actor of s.people) reuse(actor, items, (g) => model(g, actor))
    for (const prop of s.objects) reuse(prop, items, (g) => furniture(g, prop))
    for (const key of cached.keys()) if (!retained.has(key)) cached.delete(key)
    items.add(new T.AmbientLight(0xffffff, s.room.ambient * exposure(s.camera, true)))
    const max = st.quality === '精细' ? 4 : st.quality === '标准' ? 2 : 1
    let count = 0
    for (const l of s.lights) {
      fixture(tools, s, l, st.sel === l.id)
      if (!l.enabled || !l.intensity) continue
      const [w, h] = modifierSize(l)
      const { intensity, angle, penumbra } = beam(l, s.camera)
      const light = at(
        items,
        new T.SpotLight(lightColor(l), intensity, 0, angle, penumbra, 2),
        ...world(s, l),
      )
      if (l.gobo !== '无') light.map = pattern(l)
      light.target = at(items, new T.Object3D())
      light.target.position.copy(light.position).add(vector(l))
      light.castShadow = count++ < max
      if (light.castShadow) {
        const size = st.quality === '精细' ? 1024 : st.quality === '标准' ? 512 : 256
        light.shadow.mapSize.set(size, size)
        light.shadow.camera.near = 0.08
        light.shadow.camera.far = 20
        light.shadow.radius = clamp((Math.sqrt(w * h) * size * 0.018) / l.distance, 0.55, 12)
        light.shadow.bias = -0.00012
        light.shadow.normalBias = 0.0022
      }
    }
    // An approximate one-bounce fill. The board does not act as a calibrated source.
    for (const p of s.objects.filter((o) => o.kind === 'bounce' && o.visible)) {
      const energy = s.lights
        .filter((l) => l.enabled)
        .reduce(
          (n, l) =>
            n +
            (l.intensity * exposure(s.camera, l.kind === 'continuous')) /
              (1 + new T.Vector3(...world(s, l)).distanceToSquared(new T.Vector3(p.x, p.y + p.h / 2, p.z))),
          0,
        )
      const bounce = at(
        items,
        new T.PointLight(p.color, energy * p.w * p.h * 0.075, 5),
        p.x,
        p.y + p.h / 2,
        p.z,
      )
      bounce.translateZ(0.05)
    }
    cameraRig(tools, s)
    tools.traverse((child) => {
      child.castShadow = false
    })
    const r = s.room
    floorGrid(grid, r.width, r.length)
    const a = anchor(s),
      c = s.camera
    cam.position.set(...world(s, c))
    cam.lookAt(a.x + c.offset, c.aim, a.z)
    const { a: aspect, fov } = lens(c)
    cam.aspect = aspect
    cam.fov = fov
    cam.updateProjectionMatrix()
    space.background = new T.Color(r.wall).multiplyScalar(0.19)
    dirty = false
  }
  function photo(out: HTMLCanvasElement, side: number) {
    const c = current.camera,
      a = cam.aspect
    const w = Math.round(side * Math.min(a, 1)),
      h = Math.round(side / Math.max(a, 1))
    resize(w, h)
    tools.visible = grid.visible = fill.visible = false
    target.setSize(w, h)
    gl.setRenderTarget(target)
    gl.render(space, cam)
    gl.setRenderTarget(null)
    const u = post.uniforms
    u.image.value = target.texture
    u.depth.value = target.depthTexture
    const white = new T.Color(kelvinToHex(c.wb)),
      ref = new T.Color(kelvinToHex(5500))
    u.wb.value.set(ref.r / white.r, ref.g / white.g, ref.b / white.b)
    const focus = c.autoFocus ? Math.hypot(c.distance - 0.09, c.height - c.aim) : c.focus
    u.focus.value = focus
    u.aspect.value = a
    u.blur.value = c.dof
      ? c.focal ** 2 / (2 * c.aperture * Math.max(50, focus * 1000 - c.focal) * lens(c).height)
      : 0
    gl.setViewport(0, 0, w, h)
    gl.render(screen, ortho)
    copy(out, w, h)
    tools.visible = fill.visible = true
    grid.visible = studio.getState().grid
    for (const old of recycle.splice(0)) release(old)
  }
  function exportPhoto(side: number) {
    if (dirty) rebuild()
    const out = document.createElement('canvas')
    photo(out, side)
    if (side > 1100) {
      target.setSize(4, 4)
      gl.setSize(8, 8, false)
    }
    return out
  }
  function draw() {
    frame = 0
    const st = studio.getState()
    if (dirty) rebuild()
    const w = Math.max(1, main.clientWidth),
      h = Math.max(1, main.clientHeight)
    const q = st.quality === '省电' ? 0.72 : 1
    if (renderPhoto || st.view === 'camera') {
      const side =
        st.view === 'camera'
          ? Math.min(1650, Math.max(w, h) * 1.3)
          : st.quality === '省电'
            ? 300
            : st.quality === '精细'
              ? 850
              : 540
      photo(live, side)
      histogram(hist, live)
      renderPhoto = false
    }
    controls.enabled = st.view === 'orbit' && !drag
    if (st.view === 'camera') {
      main.width = w
      main.height = h
      const scale = Math.min((w - 24) / live.width, (h - 30) / live.height)
      const dw = live.width * scale,
        dh = live.height * scale
      canvas2d(main).drawImage(live, (w - dw) / 2, (h - dh) / 2, dw, dh)
    } else {
      tools.visible = fill.visible = true
      grid.visible = st.grid
      editor.aspect = w / h
      editor.updateProjectionMatrix()
      const extent = Math.max(
        3.15,
        (3.15 * h) / w,
        ...[...current.lights, current.camera].map((o) => {
          const [x, , z] = world(current, o)
          return Math.max(Math.abs(z) + 0.65, ((Math.abs(x) + 0.65) * h) / w)
        }),
      )
      top.left = (-extent * w) / h
      top.right = -top.left
      top.top = extent
      top.bottom = -extent
      top.updateProjectionMatrix()
      const perspective = st.view === 'top' ? top : editor
      perspective.updateMatrixWorld()
      current.lights.forEach((light, i) => {
        const badge = main.parentElement?.querySelector<HTMLElement>('[data-lamp="' + i + '"]')
        if (!badge) return
        const pos = new T.Vector3(...world(current, light)).project(perspective)
        badge.hidden = pos.z > 1 || pos.z < -1 || Math.abs(pos.x) > 0.94 || Math.abs(pos.y) > 0.9
        badge.style.left = (pos.x + 1) * 50 + '%'
        badge.style.top = (1 - pos.y) * 50 + '%'
      })
      const width = Math.round(w * q),
        height = Math.round(h * q)
      resize(width, height)
      gl.render(space, st.view === 'top' ? top : editor)
      copy(main, width, height)
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
  let drag: { id: string; dx: number; dz: number; x: number; y: number } | undefined
  function pointer(e: PointerEvent) {
    const b = main.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2),
      studio.getState().view === 'top' ? top : editor,
    )
  }
  function down(e: PointerEvent) {
    const st = studio.getState()
    if (st.view === 'camera' || e.button !== 0 || !current) return
    pointer(e)
    const hit = ray.intersectObjects([tools, items], true).find((hit) => {
      let obj: T.Object3D | null = hit.object
      while (obj) {
        if (!obj.visible) return false
        obj = obj.parent
      }
      return hit.object instanceof T.Mesh
    })
    if (!hit) return
    let o: T.Object3D | null = hit.object
    while (o && !o.userData.id) o = o.parent
    if (!o) return
    e.stopImmediatePropagation()
    st.select(o.userData.id)
    controls.enabled = false
    plane.constant = -hit.point.y
    drag = {
      id: o.userData.id,
      dx: o.position.x - hit.point.x,
      dz: o.position.z - hit.point.z,
      x: e.clientX,
      y: e.clientY,
    }
    main.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent) {
    if (!drag || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3) return
    pointer(e)
    const p = ray.ray.intersectPlane(plane, new T.Vector3())
    if (p) studio.getState().move(drag.id, p.x + drag.dx, p.z + drag.dz)
  }
  function up() {
    drag = undefined
    controls.enabled = studio.getState().view === 'orbit'
  }
  main.addEventListener('pointerdown', down, true)
  main.addEventListener('pointermove', move)
  main.addEventListener('lostpointercapture', up)
  controls.addEventListener('change', schedule)
  const unsub = studio.subscribe((s, last) => {
    if (
      s.p.scene !== last.p.scene ||
      s.sel !== last.sel ||
      s.solo !== last.solo ||
      s.quality !== last.quality
    )
      dirty = renderPhoto = true
    if (s.view !== last.view) renderPhoto = true
    if (dirty || renderPhoto || s.grid !== last.grid) schedule()
  })
  const observer = new ResizeObserver(schedule)
  observer.observe(main)
  schedule()
  return {
    exportPhoto,
    home: () => {
      home()
      studio.setState({ view: 'orbit' })
      schedule()
    },
    dispose: () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      unsub()
      controls.dispose()
      main.removeEventListener('pointerdown', down, true)
      main.removeEventListener('pointermove', move)
      main.removeEventListener('lostpointercapture', up)
      recycle.forEach(release)
      release(space)
      release(screen)
      gl.dispose()
      target.dispose()
    },
  }
}
