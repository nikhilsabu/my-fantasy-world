import { useGame } from '../stores/game';

/** Keyboard and mouse state, read once per frame by the player rig. */
export const input = { keys: new Set<string>(), dx: 0, dy: 0, wheel: 0, locked: false, /** Keys pressed since the rig last looked. */ taps: [] as string[] };
const blocked = () => { const s = useGame.getState(); return s.phase !== 'playing' || s.paused || s.mapOpen || s.teleportOpen; };
let canvas: HTMLElement | null = null;

export function lockPointer(): void {
  try { const p = canvas?.requestPointerLock?.() as unknown as Promise<void> | undefined; p?.catch?.(() => { /* drag-to-look still works */ }); } catch { /* same fallback */ }
}
export function resume(): void { useGame.getState().set({ paused: false, mapOpen: false, teleportOpen: false }); lockPointer(); }

export function attachInput(el: HTMLElement): () => void {
  canvas = el;
  const open = (k: 'mapOpen' | 'teleportOpen') => { const s = useGame.getState(); if (s[k]) resume(); else { s.set({ mapOpen: false, teleportOpen: false, [k]: true }); input.keys.clear(); document.exitPointerLock?.(); } };
  const down = (e: KeyboardEvent) => {
    const s = useGame.getState();
    if (s.phase !== 'playing') return;
    if (e.code === 'Escape') { if (s.mapOpen || s.teleportOpen || s.paused) resume(); else { s.set({ paused: true }); input.keys.clear(); } e.preventDefault(); return; }
    if (s.paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM') return open('mapOpen');
    if (e.code === 'KeyG') return open('teleportOpen');
    if (s.mapOpen || s.teleportOpen) return;
    if (e.code === 'KeyC') s.cycleView(); else if (e.code === 'KeyF') s.toggleFly(); else if (e.code === 'KeyT') s.nextTime(); else if (e.code === 'KeyR') s.nextWeather(); else if (e.code === 'KeyP') s.set({ showFps: !s.showFps }); else if (e.code === 'KeyV') s.toggleCinema(); else if (e.code === 'KeyH') s.set({ hudHidden: !s.hudHidden });
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    input.keys.add(e.code); input.taps.push(e.code);
  };
  const up = (e: KeyboardEvent) => input.keys.delete(e.code);
  const move = (e: MouseEvent) => { if (blocked() || !(input.locked || (e.buttons & 1 && e.target === el))) return; input.dx += Math.max(-180, Math.min(180, e.movementX)); input.dy += Math.max(-180, Math.min(180, e.movementY)); };
  const wheel = (e: WheelEvent) => { if (!blocked()) input.wheel += Math.sign(e.deltaY); };
  const click = () => { if (!blocked() && !input.locked) lockPointer(); };
  const lock = () => {
    const was = input.locked; input.locked = document.pointerLockElement === el;
    const s = useGame.getState();
    if (was && !input.locked && s.phase === 'playing' && !s.mapOpen && !s.teleportOpen) { input.keys.clear(); s.set({ paused: true }); }
  };
  const blur = () => input.keys.clear();
  window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('mousemove', move); window.addEventListener('blur', blur);
  el.addEventListener('wheel', wheel, { passive: true }); el.addEventListener('click', click); document.addEventListener('pointerlockchange', lock);
  return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('mousemove', move); window.removeEventListener('blur', blur); el.removeEventListener('wheel', wheel); el.removeEventListener('click', click); document.removeEventListener('pointerlockchange', lock); };
}
