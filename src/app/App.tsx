import { Canvas } from '@react-three/fiber'
import { StudioScene } from '../scene/StudioScene'
import { useStudioStore } from '../state/studio'

export function App() {
  const intensity = useStudioStore(s => s.intensity)
  const setIntensity = useStudioStore(s => s.setIntensity)
  return (
    <main className="workspace">
      <header><strong>RINGO</strong><span>Phase 0 / Intel Mac preview</span></header>
      <section className="viewport">
        <Canvas shadows dpr={1} frameloop="demand" camera={{ position: [4, 3, 5], fov: 45 }}
          fallback={<p>WebGL 2 is unavailable on this device.</p>}>
          <StudioScene />
        </Canvas>
      </section>
      <aside>
        <label htmlFor="intensity">Test light intensity: {intensity.toFixed(1)}</label>
        <input id="intensity" type="range" min="0" max="12" step="0.1" value={intensity}
          onChange={event => setIntensity(Number(event.target.value))} />
        <small>Uncalibrated test scene · not a physical exposure reference.</small>
      </aside>
    </main>
  )
}
