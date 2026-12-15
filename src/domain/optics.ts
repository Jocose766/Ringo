// Geometry and preview approximations; not calibrated light output.
export function polar(azimuth: number, distance: number, height: number): [number, number, number] {
  const angle = (azimuth * Math.PI) / 180
  return [Math.sin(angle) * distance, height, Math.cos(angle) * distance]
}
// Vertical FOV for a nominal 36 x 24 mm full-frame camera.
export function focalToFov(focal: number): number {
  return (2 * Math.atan(24 / (2 * focal)) * 180) / Math.PI
}
export function kelvinToHex(k: number): string {
  const t = k / 100
  const clamp = (x: number) =>
    Math.round(Math.max(0, Math.min(255, x)))
      .toString(16)
      .padStart(2, '0')
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592
  const g =
    t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307
  return '#' + clamp(r) + clamp(g) + clamp(b)
}
