import { useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { StudioScene } from '../scene/StudioScene'
import { defaultProject, MAX_LIGHTS, modifiers, modifierLabels, parseProject, preset, useStudioStore, type Modifier, type View } from '../state/studio'

function Slider({ label, value, min, max, step = 1, unit = '', change }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; change: (n: number) => void }) {
  return <label className="slider"><span>{label}<b>{value.toFixed(step < 1 ? 1 : 0)} {unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={e => change(Number(e.target.value))} /></label>
}
const views: { value: View; label: string }[] = [{ value: 'orbit', label: '自由视角' }, { value: 'camera', label: '相机取景' }, { value: 'top', label: '俯视图' }]
export function App() {
  const s = useStudioStore()
  const p = s.project
  const selected = p.lights.find(l => l.id === s.selected)
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('本地工作区 · 未校准预演')
  const [quality, setQuality] = useState(true)
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'ringo-studio.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('方案文件已请求下载')
  }
  const importFile = async (f: File | undefined) => {
    if (!f) return
    try {
      if (f.size > 1024 * 1024) throw new Error('项目文件过大')
      s.load(parseProject(JSON.parse(await f.text())))
      setMessage('方案已载入')
    } catch (err) { setMessage('导入失败：' + (err instanceof Error ? err.message : '无效文件')) }
    finally { if (file.current) file.current.value = '' }
  }
  return <main className="workspace">
    <header><div className="brand">RINGO <small>摄影布光 / 0.1</small></div><div className="actions">
      <button onClick={() => { s.load(defaultProject()); setMessage('已重置场景') }}>新建</button>
      <button onClick={() => file.current?.click()}>打开方案</button><button className="primary" onClick={save}>保存方案</button>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => void importFile(e.target.files?.[0])} />
    </div></header>
    <div className="workbody">
      <aside className="left panel">
        <h2>场景 / 灯具 <span>{p.lights.length}/{MAX_LIGHTS}</span></h2>
        <button className="wide" disabled={p.lights.length >= MAX_LIGHTS} onClick={s.addLight}>＋ 添加灯具</button>
        {p.lights.map(l => <div key={l.id} className={'lightrow ' + (l.id === s.selected ? 'selected' : '')}>
          <input type="checkbox" aria-label={'启用 ' + l.name} checked={l.enabled} onChange={e => s.updateLight(l.id, { enabled: e.target.checked })} />
          <button className="lightname" onClick={() => s.select(l.id)}>{l.name}<small>{modifierLabels[l.modifier]}</small></button>
          <button className="delete" aria-label={'删除 ' + l.name} onClick={() => s.removeLight(l.id)}>×</button>
        </div>)}
        <h2>布光预设</h2>
        {([{ key: 'three', label: '三点布光' }, { key: 'rembrandt', label: '伦勃朗光（起始灯位）' }, { key: 'butterfly', label: '蝴蝶光（起始灯位）' }] as const).map(item => <button className="wide preset" key={item.key} onClick={() => { s.load({ ...p, lights: preset(item.key) }); setMessage('已应用 ' + item.label) }}>{item.label}</button>)}
        <h2>影棚</h2>
        <label className="inline">背景色 <input type="color" value={p.backdrop} onChange={e => s.setBackdrop(e.target.value)} /></label>
        <label className="field">模特姿势<select value={p.pose} onChange={e => s.setPose(e.target.value === 'portrait' ? 'portrait' : 'neutral')}><option value="neutral">站姿</option><option value="portrait">人像姿势</option></select></label>
      </aside>
      <section className="center">
        <nav className="viewbar">{views.map(v => <button key={v.value} className={s.view === v.value ? 'active' : ''} onClick={() => s.setView(v.value)}>{v.label}</button>)}<label className="inline quality"><input type="checkbox" checked={quality} onChange={e => setQuality(e.target.checked)} /> 阴影</label></nav>
        <div className={'viewport ' + (s.view === 'camera' ? 'camera-view' : '')}>
          <Canvas shadows={quality} dpr={1} frameloop="demand" camera={{ position: [4.6, 3.4, 5.8], fov: 45 }} gl={{ antialias: false, powerPreference: 'low-power' }} fallback={<p>此设备无法创建 WebGL 2 渲染环境。</p>}><StudioScene /></Canvas>
        </div>
        <div className="viewhint">{s.view === 'orbit' ? '鼠标拖动旋转 · 滚轮缩放 · 点击灯具选中' : s.view === 'camera' ? '全画幅 3:2 取景 · 通过右侧调整焦距和机位' : '俯视灯位 · 点击灯具选中'}</div>
      </section>
      <aside className="right panel">
        <h2>灯具参数</h2>
        {selected ? <>
          <label className="field">名称<input value={selected.name} maxLength={40} onChange={e => s.updateLight(selected.id, { name: e.target.value })} /></label>
          <label className="field">控光附件<select value={selected.modifier} onChange={e => s.updateLight(selected.id, { modifier: e.target.value as Modifier })}>{modifiers.map(m => <option key={m} value={m}>{modifierLabels[m]}</option>)}</select></label>
          <Slider label="方位角" min={-180} max={180} value={selected.azimuth} unit="°" change={azimuth => s.updateLight(selected.id, { azimuth })} />
          <Slider label="距模特距离" min={.6} max={6} step={.1} value={selected.distance} unit="m" change={distance => s.updateLight(selected.id, { distance })} />
          <Slider label="灯高" min={.4} max={4} step={.1} value={selected.height} unit="m" change={height => s.updateLight(selected.id, { height })} />
          <Slider label="光强（预演）" min={0} max={150} value={selected.intensity} change={intensity => s.updateLight(selected.id, { intensity })} />
          <Slider label="色温" min={2700} max={8500} step={100} value={selected.temperature} unit="K" change={temperature => s.updateLight(selected.id, { temperature })} />
        </> : <p className="muted">请选择或添加灯具。</p>}
        <h2>相机 / 全画幅</h2>
        <Slider label="焦距" min={24} max={135} value={p.camera.focal} unit="mm" change={focal => s.setCamera({ focal })} />
        <Slider label="拍摄距离" min={1.5} max={8} step={.1} value={p.camera.distance} unit="m" change={distance => s.setCamera({ distance })} />
        <Slider label="机位高度" min={.5} max={3} step={.1} value={p.camera.height} unit="m" change={height => s.setCamera({ height })} />
        <Slider label="机位方位" min={-180} max={180} value={p.camera.azimuth} unit="°" change={azimuth => s.setCamera({ azimuth })} />
      </aside>
    </div>
    <footer role="status">{message}<span>WebGL 2 · DPR 1 · 最多两盏灯投影</span></footer>
  </main>
}
