export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function nextWanted(current, amount = 1) { return clamp(current + amount, 0, 5); }
export function speedStep(speed, throttle, dt) {
  const accelerated = speed + throttle * 23 * dt;
  return clamp(accelerated * Math.exp(-(throttle ? 0.32 : 1.4) * dt), -12, 30);
}
export const checkpoints = [
  { x: 0, z: -90, name: 'Оушен-драйв' },
  { x: 90, z: -90, name: 'Арт-деко' },
  { x: 90, z: 0, name: 'Неоновый квартал' },
  { x: 0, z: 90, name: 'Пальмовая авеню' },
  { x: -90, z: 0, name: 'Закатный бульвар' }
];
