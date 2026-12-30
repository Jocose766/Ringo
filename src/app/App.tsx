import { useRef, useState, useEffect, type ReactNode } from 'react'
import { version } from '../../package.json'
import {
  Aperture,
  Box,
  Camera,
  ChevronDown,
  ChevronRight,
  Check,
  CopyPlus,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  FolderOpen,
  Grid2X2,
  Image,
  Layers3,
  Lightbulb,
  Maximize2,
  Move3d,
  Octagon,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Scan,
  Square,
  Star,
  Trash2,
  Undo2,
  UserRound,
  Users,
  Video,
  X,
  CircleHelp,
  ChartNoAxesColumn,
  Printer,
  Focus,
  Sun,
  LayoutGrid,
  History,
  Map,
  RectangleVertical,
  ArrowLeftRight,
  Gauge,
  CloudOff,
  Keyboard,
  MousePointer2,
} from 'lucide-react'
import { studio, reset, effective, notify, saveSeparateProject, type View } from '../state/studio'
import {
  lamp,
  meter,
  person,
  prop,
  props,
  mods,
  recipes,
  MAX_LIGHTS,
  MAX_SHOTS,
  type Shot,
  type Light,
} from '../domain/project'
import { parseProject } from '../domain/io'
import { assets, createEngine, type Engine } from '../scene/render'
import { Plan, Diagram } from './Plan'
import { Inspector } from './Inspector'
const covers = import.meta.glob<string>('../assets/preset-*.jpg', {
  eager: true,
  query: '?inline',
  import: 'default',
})
function file(name: string, url: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
}
function downloadJson(name: string, data: string) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  file(name + '.ringo.json', url)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function save() {
  const p = studio.getState().p
  downloadJson(p.name || 'Ringo', JSON.stringify(p))
}
function LightIcon({ l }: { l: Light }) {
  const Icon =
    l.modifier === 'octa'
      ? Octagon
      : l.modifier === 'strip'
        ? RectangleVertical
        : l.modifier === 'softbox'
          ? Square
          : Sun
  return <Icon />
}
function ignoreKey(e: KeyboardEvent) {
  return e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat
}
function Library() {
  const {
    p: { scene: s },
    sel,
    select,
    patch,
    solo,
    insert,
  } = studio()
  const [show, menu] = useState(false)
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (!ignoreKey(e) && e.key === 'Escape') menu(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])
  const toggle = (id: string) => studio.setState({ solo: id === solo ? '' : id })
  function row(id: string, name: string, icon: ReactNode, enabled?: boolean, l?: Light) {
    return (
      <div
        className={
          'object ' +
          (id === sel ? 'active ' : '') +
          (enabled === false || (l && solo && solo !== id) ? 'muted' : '')
        }
        key={id}
      >
        <button className="objname" title={name} onClick={() => select(id)}>
          {icon}
          <span>{name || '未命名'}</span>
          {l && <small>{mods[l.modifier].replace('柔光箱', '')}</small>}
        </button>
        {l && (
          <button
            className={'solo ' + (id === solo ? 'chosen' : '')}
            title={'独显 ' + name}
            aria-pressed={id === solo}
            onClick={() => toggle(id)}
          >
            S
          </button>
        )}
        {enabled !== undefined ? (
          <button
            title={(enabled ? '隐藏 ' : '显示 ') + name}
            onClick={() => {
              if (l) studio.setState({ solo: '' })
              patch(id, l ? { enabled: !enabled } : { visible: !enabled })
            }}
          >
            {enabled ? <Eye /> : <EyeOff />}
          </button>
        ) : (
          <button title={'设置' + name} onClick={() => select(id)}>
            <ChevronRight />
          </button>
        )}
      </div>
    )
  }
  return (
    <aside className="left">
      <div className="panelhead">
        <Layers3 />
        场景
        <div className="spacer" />
        <button className="add" aria-label="添加对象" onClick={() => menu(!show)}>
          <Plus />
          添加
          <ChevronDown />
        </button>
        {show && (
          <>
            <div className="backdrop" onClick={() => menu(false)} />
            <div className="menu addmenu" onClick={() => menu(false)}>
              <button
                disabled={s.lights.length >= MAX_LIGHTS}
                onClick={() =>
                  insert('lights', lamp('灯具 ' + (s.lights.length + 1), -80 + s.lights.length * 27))
                }
              >
                <Lightbulb />
                添加灯具
              </button>
              <button
                disabled={s.people.length >= 4}
                onClick={() =>
                  insert('people', {
                    ...person(0.75 * s.people.length),
                    name: '人物 ' + (s.people.length + 1),
                  })
                }
              >
                <Users />
                添加人物
              </button>
              {Object.entries(props).map(([k, v]) => (
                <button
                  disabled={s.objects.length >= 16}
                  key={k}
                  onClick={() => insert('objects', prop(k as keyof typeof props))}
                >
                  <Box />
                  {v}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="tree scroll">
        <h4>
          灯光{' '}
          <small>
            {s.lights.length} / {MAX_LIGHTS}
          </small>
        </h4>
        {s.lights.map((l) => row(l.id, l.name, <LightIcon l={l} />, l.enabled, l))}
        <button
          className="addlight"
          disabled={s.lights.length >= MAX_LIGHTS}
          onClick={() => insert('lights', lamp('灯具 ' + (s.lights.length + 1), -80 + s.lights.length * 27))}
        >
          <Plus />
          添加灯具
        </button>
        <h4>对象控制</h4>
        {s.people.map((a) => row(a.id, a.name, <UserRound />, a.visible))}
        {s.objects.map((o) => row(o.id, o.name, <Box />, o.visible))}
        {row('camera', '相机', <Video />)}
        {row('room', '影棚', <Box />)}
      </div>
      <div className="maparea">
        <div className="panelhead">
          <Map />
          俯视灯位图
          <div className="spacer" />
          <button title="放大俯视图" onClick={() => studio.setState({ view: 'top' })}>
            <Maximize2 />
          </button>
        </div>
        <Plan s={effective(s, solo)} />
      </div>
    </aside>
  )
}
function saveImage(engine: Engine | undefined, side: number, label: string) {
  if (!engine) return
  try {
    file(label + '.jpg', engine.exportPhoto(side).toDataURL('image/jpeg', 0.96))
  } catch {
    notify('显存不足，请降低输出尺寸')
  }
}
const views = [
  ['orbit', '自由视角', Move3d],
  ['top', '俯视图', LayoutGrid],
  ['camera', '相机取景', Camera],
] as const
const loadAssets = assets()
function Meter() {
  const { p, solo } = studio()
  const s = effective(p.scene, solo)
  const list = s.lights.map((l) => ({ name: l.name, value: meter(l, s) }))
  const max = Math.max(0, ...list.map((x) => x.value))
  return (
    <div className="prompt">
      <h3>面部参考点 · 相对直射光</h3>
      <p>
        以最亮的一盏为 0
        EV。按灯距、照射角、色片和相机曝光估算，未计入遮挡、投影图案和反射，不能替代现场测光。
      </p>
      {list.map(({ name, value }, i) => (
        <div key={i} className="meter">
          <span>
            {i + 1} {name}
          </span>
          <progress max={max || 1} value={value} />
          <b>{value > 0 ? Math.log2(value / max).toFixed(1) + ' EV' : '—'}</b>
        </div>
      ))}
      {!max && <p>没有直射光覆盖参考点。</p>}
    </div>
  )
}
export function App() {
  const st = studio(),
    { p, view, grid, ready, solo, guides, recovery } = st,
    original = recovery?.raw,
    s = p.scene,
    c = s.camera
  const main = useRef<HTMLCanvasElement>(null),
    live = useRef<HTMLCanvasElement>(null),
    hist = useRef<HTMLCanvasElement>(null),
    engine = useRef<Engine | undefined>(undefined),
    open = useRef<HTMLInputElement>(null)
  const [dialog, modal] = useState(''),
    [error, fail] = useState(false),
    [tab, shelf] = useState(0),
    [chart, showChart] = useState(true),
    [compare, pair] = useState([0, 1]),
    [exportSide, size] = useState(1920)
  const [preview, render] = useState(''),
    strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let active = true
    loadAssets
      .then(() => {
        if (!active) return
        engine.current = createEngine(main.current!, live.current!, hist.current!)
        studio.setState({ ready: true })
      })
      .catch((e) => {
        console.error(e)
        fail(true)
      })
    return () => {
      active = false
      engine.current?.dispose()
    }
  }, [])
  async function read(f?: File) {
    if (!f) return
    try {
      if (f.size > 4 * 1024 * 1024) throw Error('方案超过 4 MB')
      const parsed = parseProject(JSON.parse(await f.text()))
      st.load(parsed)
      shelf(parsed.shots.length ? 1 : 0)
      engine.current?.home()
      notify('方案已打开，可撤销')
    } catch {
      notify('文件格式错误或不受支持，未替换当前方案')
    }
  }
  function setView(view: View) {
    studio.setState({ view })
  }
  function snap() {
    if (!engine.current) return
    if (p.shots.length >= MAX_SHOTS) {
      notify('已有 16 张快照，请先删除一张')
      shelf(1)
      return
    }
    const shotScene = effective(s, solo)
    const canvas = engine.current.exportPhoto(480)
    let thumb = canvas.toDataURL('image/jpeg', 0.87)
    if (thumb.length > 115000) thumb = engine.current.exportPhoto(240).toDataURL('image/jpeg', 0.7)
    const shot: Shot = {
      scene: solo ? { ...shotScene, preset: '' } : shotScene,
      thumb,
      label: '快照 ' + String(p.shots.length + 1).padStart(2, '0'),
      star: false,
    }
    st.shots([shot, ...p.shots])
    shelf(1)
    requestAnimationFrame(() => strip.current?.scrollTo({ left: 0 }))
    notify('已拍摄，可从快照恢复全部参数')
  }
  function restore(shot: Shot) {
    st.edit({ scene: shot.scene })
    studio.setState({ sel: shot.scene.lights[0]?.id || 'camera', solo: '' })
    modal('')
    notify('已恢复 ' + shot.label)
  }
  function updateShot(i: number, d: Partial<Shot>) {
    st.edit({ shots: p.shots.map((o, k) => (i === k ? { ...o, ...d } : o)) }, 'label' in d ? 'label' + i : '')
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (ignoreKey(e)) return
      if (e.key === 'Escape') {
        modal('')
        return
      }
      if (dialog) return
      const target = e.target
      if (target instanceof HTMLElement && target.isContentEditable) return
      if (target instanceof HTMLTextAreaElement) return
      if (target instanceof HTMLInputElement && !['checkbox', 'radio', 'range'].includes(target.type)) return
      const key = e.key.toLowerCase()
      if (e.ctrlKey || e.metaKey) {
        if (key === 's') {
          e.preventDefault()
          save()
        }
        if (key === 'z') {
          e.preventDefault()
          st.undo(e.shiftKey)
        }
        if (key === 'o') {
          e.preventDefault()
          open.current?.click()
        }
        return
      }
      if (target instanceof Element && target.closest('input, select')) return
      if (key === ' ' && target instanceof Element && target.closest('button, a[href], summary')) return
      if (['1', '2', '3'].includes(key)) setView(views[+key - 1][0])
      if (key === ' ') {
        e.preventDefault()
        snap()
      }
      if (key === 'f') engine.current?.home()
      if (key === 'delete' || key === 'backspace') st.remove(st.sel)
      if (key === 's' && s.lights.some((l) => l.id === st.sel))
        studio.setState({ solo: solo === st.sel ? '' : st.sel })
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  function exportDialog() {
    if (engine.current) {
      render(engine.current.exportPhoto(720).toDataURL('image/jpeg', 0.92))
      modal('导出照片')
    }
  }
  return (
    <main className="workspace">
      <header>
        <div className="brand">
          <Aperture />
          Ringo
        </div>
        <input
          aria-label="项目名称"
          className="project"
          maxLength={42}
          value={p.name}
          onChange={(e) => st.edit({ name: e.target.value }, 'name')}
          placeholder="未命名方案"
        />
        <span className="local">
          {st.saved ? <Check /> : <CloudOff />}
          {recovery ? '自动保存已暂停' : st.saved ? '本地已保存' : '未保存'}
        </span>
        <i />
        <button title="撤销 ⌘Z" disabled={!st.prev.length} onClick={() => st.undo()}>
          <Undo2 />
        </button>
        <button title="重做 ⇧⌘Z" disabled={!st.next.length} onClick={() => st.undo(true)}>
          <Redo2 />
        </button>
        <div className="spacer" />
        <button title="使用帮助" onClick={() => modal('使用帮助')}>
          <CircleHelp />
        </button>
        <i />
        <button title="新建项目" onClick={() => modal('新建项目')}>
          <FilePlus2 />
          <span>新建</span>
        </button>
        <button title="打开方案" onClick={() => open.current?.click()}>
          <FolderOpen />
          <span>打开</span>
        </button>
        <input
          ref={open}
          type="file"
          hidden
          accept=".json,application/json"
          onChange={(e) => {
            void read(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <button title="保存方案" onClick={save}>
          <Save />
          <span>保存</span>
        </button>
        <button className="outline" onClick={() => modal('灯位图')}>
          <Map />
          灯位图
        </button>
        <button className="primary" disabled={!ready} onClick={exportDialog}>
          <Download />
          导出照片
        </button>
      </header>
      {recovery && (
        <div role="alert" className="recovery">
          未能恢复上次工作区，已暂停自动保存。
          {original == null ? (
            '浏览器无法读取存档，请检查存储权限。'
          ) : (
            <button className="outline" onClick={() => downloadJson('Ringo-原始存档', original)}>
              下载原始存档
            </button>
          )}
          <button className="outline" onClick={save}>
            下载当前方案
          </button>
          <button className="primary" onClick={saveSeparateProject}>
            另存新项目并开启自动保存
          </button>
        </div>
      )}
      <div className="body">
        <Library />
        <section className="center">
          <div className="viewport">
            <canvas ref={main} className={'scene ' + view} />
            {view !== 'camera' &&
              s.lights.map((l, i) => (
                <button
                  key={l.id}
                  data-lamp={i}
                  title={'选中 ' + l.name}
                  onClick={() => st.select(l.id)}
                  className={'badge ' + (st.sel === l.id ? 'selected' : '')}
                >
                  {i + 1} {l.name}
                </button>
              ))}
            <div className="toolrow">
              <div className="seg">
                {views.map(([v, label, Icon]) => (
                  <button
                    key={v}
                    title={label}
                    className={view === v ? 'current' : ''}
                    onClick={() => setView(v)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="seg">
                <button
                  className={grid ? 'on' : ''}
                  title="地面网格"
                  onClick={() => studio.setState({ grid: !grid })}
                >
                  <Grid2X2 />
                </button>
                <button title="重置视角 F" onClick={() => engine.current?.home()}>
                  <RotateCcw />
                </button>
              </div>
            </div>
            {solo && (
              <button className="soloTag" onClick={() => studio.setState({ solo: '' })}>
                单灯预览 · 恢复全部 <X />
              </button>
            )}
            {!ready && (
              <div className="wait">
                {error ? '无法加载影棚，请使用支持 WebGL 2 的浏览器并开启硬件加速' : '正在准备影棚…'}
              </div>
            )}
            <div className="hint">
              <MousePointer2 />
              {view === 'orbit'
                ? '拖动对象移位 · 拖动空白旋转 · 滚轮缩放'
                : view === 'camera'
                  ? '相机画面 · 选择相机调整构图'
                  : '拖动灯具或人物调整位置'}
            </div>
          </div>
          <section className="shelf">
            <div className="panelhead tabs">
              <button className={!tab ? 'selected' : ''} onClick={() => shelf(0)}>
                <LayoutGrid />
                布光预设
              </button>
              <button className={tab ? 'selected' : ''} onClick={() => shelf(1)}>
                <History />
                快照 <b>{p.shots.length}</b>
              </button>
              <div className="spacer" />
              {tab === 1 && p.shots.length >= 2 && (
                <button
                  onClick={() => {
                    pair([0, 1])
                    modal('快照对比')
                  }}
                >
                  <ArrowLeftRight />
                  对比
                </button>
              )}
              <button
                title="向左"
                onClick={() => strip.current?.scrollBy({ left: -340, behavior: 'smooth' })}
              >
                <ChevronRight style={{ transform: 'rotate(180deg)' }} />
              </button>
              <button title="向右" onClick={() => strip.current?.scrollBy({ left: 340, behavior: 'smooth' })}>
                <ChevronRight />
              </button>
            </div>
            <div className="strip" key={tab} ref={strip}>
              {!tab ? (
                recipes.map((r) => (
                  <button
                    key={r.id}
                    className={'tile ' + (s.preset === r.id ? 'picked' : '')}
                    onClick={(e) => {
                      st.apply(r.id)
                      // Pointer selection returns Space to the studio. Keyboard activation keeps focus.
                      if (e.detail > 0) e.currentTarget.blur()
                    }}
                  >
                    {covers[`../assets/preset-${r.id}.jpg`] ? (
                      <img src={covers[`../assets/preset-${r.id}.jpg`]} />
                    ) : (
                      <Sun />
                    )}
                    <span>{r.name}</span>
                    {s.preset === r.id && <Check />}
                  </button>
                ))
              ) : p.shots.length ? (
                p.shots.map((shot, i) => (
                  <div key={i} className="tile saved">
                    <button title={'恢复 ' + shot.label} onClick={() => restore(shot)}>
                      <img src={shot.thumb} />
                    </button>
                    <input
                      aria-label={'快照名称 ' + (i + 1)}
                      value={shot.label}
                      maxLength={22}
                      onChange={(e) => updateShot(i, { label: e.target.value })}
                    />
                    <div className="mini">
                      <button title="标星" onClick={() => updateShot(i, { star: !shot.star })}>
                        <Star fill={shot.star ? 'orange' : 'none'} />
                      </button>
                      <button title="删除快照" onClick={() => st.shots(p.shots.filter((_, k) => k !== i))}>
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty">
                  <CopyPlus />
                  点击「拍摄」或按空格保存当前画面和布光参数
                </div>
              )}
            </div>
          </section>
        </section>
        <aside className="right">
          <div className="panelhead">
            <Focus />
            实时取景 <div className="liveDot" />
            <div className="spacer" />
            <button title="相对测光" onClick={() => modal('相对测光')}>
              <Gauge />
            </button>
            <button title="直方图" className={chart ? 'on' : ''} onClick={() => showChart(!chart)}>
              <ChartNoAxesColumn />
            </button>
            <button
              title="构图线"
              className={guides ? 'on' : ''}
              onClick={() => studio.setState({ guides: !guides })}
            >
              <Grid2X2 />
            </button>
            <button title="切换大图" onClick={() => setView(view === 'camera' ? 'orbit' : 'camera')}>
              <Scan />
            </button>
          </div>
          <div className="preview" onClick={() => st.select('camera')}>
            <div
              className="frame"
              style={{
                aspectRatio: c.ratio.replace(':', '/'),
                width: 'min(100cqw, calc(100cqh * ' + c.ratio.replace(':', ' / ') + '))',
              }}
            >
              <canvas ref={live} className="photo" />
              {guides && <div className="guides" />}
            </div>
            <canvas className="hist" ref={hist} hidden={!chart} />
          </div>
          <div className="exif">
            <button title="编辑相机参数" onClick={() => st.select('camera')}>
              {c.focal}mm ƒ/{c.aperture} 1/{c.shutter} ISO {c.iso}
            </button>
            <button className="capture" onClick={snap} disabled={!ready}>
              <Camera />
              拍摄
            </button>
          </div>
          <Inspector />
        </aside>
      </div>
      <footer>
        <span>
          <div className="liveDot" />
          本地工作区
        </span>
        <i />
        布光预演 · 未校准
        <div className="spacer" />
        {s.room.width} × {s.room.length} × {s.room.height} m<i />
        <button onClick={() => modal('使用帮助')}>
          <Keyboard />
          快捷键
        </button>
      </footer>
      {st.notice && (
        <div role="status" className="toast">
          {st.notice}
        </div>
      )}
      {dialog && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) modal('')
          }}
        >
          <section role="dialog" className="dialog">
            <div className="panelhead">
              {dialog}
              <div className="spacer" />
              <button title="关闭" onClick={() => modal('')}>
                <X />
              </button>
            </div>
            {dialog === '相对测光' && <Meter />}
            {dialog === '新建项目' && (
              <div className="prompt">
                <p>当前项目会被替换。可以通过撤销恢复，也可以先保存一份本地文件。</p>
                <div className="actions">
                  <button onClick={save}>保存当前方案</button>
                  <button
                    className="primary"
                    onClick={() => {
                      reset()
                      shelf(0)
                      engine.current?.home()
                      modal('')
                    }}
                  >
                    确认新建
                  </button>
                </div>
              </div>
            )}
            {dialog === '灯位图' && (
              <>
                <div className="scroll sheet">
                  <Diagram name={p.name} s={effective(s, solo)} solo={solo} />
                </div>
                <div className="actions">
                  <button className="primary" onClick={() => window.print()}>
                    <Printer />
                    打印 / 存为 PDF
                  </button>
                </div>
              </>
            )}
            {dialog === '导出照片' && (
              <>
                <img className="output" src={preview} />
                <div className="actions">
                  <Image />
                  长边
                  <select value={exportSide} onChange={(e) => size(+e.target.value)}>
                    {[1200, 1920, 2560, 3200].map((n) => (
                      <option key={n} value={n}>
                        {n} px
                      </option>
                    ))}
                  </select>
                  <button
                    className="primary"
                    onClick={() => {
                      saveImage(engine.current, exportSide, p.name || 'Ringo')
                      modal('')
                    }}
                  >
                    <Download />
                    下载 JPG
                  </button>
                </div>
              </>
            )}
            {dialog === '快照对比' && (
              <div className="compare">
                {compare.map((index, k) => (
                  <div key={k}>
                    <select
                      aria-label={k ? '右侧快照' : '左侧快照'}
                      value={index}
                      onChange={(e) => pair(compare.map((n, j) => (j === k ? +e.target.value : n)))}
                    >
                      {p.shots.map((shot, i) => (
                        <option value={i} key={i}>
                          {shot.label}
                        </option>
                      ))}
                    </select>
                    <img src={p.shots[index].thumb} />
                    <button onClick={() => restore(p.shots[index])}>恢复此方案</button>
                  </div>
                ))}
              </div>
            )}
            {dialog === '使用帮助' && (
              <div className="help scroll">
                <h3>从一盏灯开始</h3>
                <p>
                  从下方选预设，拖动灯具或左侧灯位图。选中灯后向下滚动参数面板，关闭「锁定目标」可独立控制灯头。按
                  S 单独观察这盏灯，再按恢复。编辑时影棚有辅助照明，以实时取景为准。
                </p>
                <h3>拍摄与保存</h3>
                <p>
                  点击取景器编辑相机。在工作区按空格拍摄，聚焦控件时空格操作控件。点击快照恢复现场，拍两张即可对比。拍摄及导出会记录当前单灯状态。灯位图可打印为
                  PDF。保存按钮下载包含快照的 JSON，浏览器仅自动保留最近一次项目，请另存重要方案。
                </p>
                <h3>操作</h3>
                <p>
                  1 / 2 / 3 切换视图 · F 恢复视角 · 右键拖动平移
                  <br />⌘ / Ctrl + Z 撤销 · 加 Shift 重做 · ⌘ / Ctrl + S 保存
                  <br />
                  双击参数数值可键入。首位人物是灯位中心，移动时机位和灯跟随。
                </p>
                <h3>模拟范围</h3>
                <p>
                  本地近似预演，不提供实测照度。仅计算前 4 盏有效灯的阴影，其余灯仍会照明。快门仅作用于环境光及常亮灯。
                </p>
                <small>
                  Ringo {version} · GPL-3.0-only ·{' '}
                  <a href={`https://github.com/Jocose766/Ringo/tree/v${version}`} target="_blank" rel="noopener noreferrer">
                    源码与许可
                  </a>
                  <br />
                  Lee Perry-Smith head by Infinite-Realities, CC BY 3.0 · Three.js / Lucide
                </small>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
