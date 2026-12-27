// เพลงคัตซีนอัลติเมท: เล่นผ่านเครื่องเล่นฝังของ YouTube อย่างเป็นทางการ (ไม่ดาวน์โหลด/ไม่เก็บไฟล์เพลงในเกม)
import { G } from '../../core';
import { sfx } from '../../audio';

const VIDEO = 'bpOSxM0rNPM';
const START = 185; // 3:05

let box: HTMLDivElement | null = null;
let player: any = null;
let ready = false;
let wanted = false;
let failed = false; // YouTube ปฏิเสธการเล่น (ฝังไม่ได้/ถูกบล็อก)
let fallbackTimer = 0;

const volume = () => Math.round(100 * Math.max(0, Math.min(1, G.save?.settings?.volume ?? G.save?.settings?.vol ?? 0.7)));

function show(on: boolean) {
  if (!box) return;
  box.style.left = on ? 'auto' : '-9999px';
  box.style.right = on ? '10px' : 'auto';
  box.style.opacity = on ? '1' : '0';
}

/** โหลดเครื่องเล่นไว้ล่วงหน้า เพื่อให้เริ่มทันทีตอนคัตซีน */
export function preloadMusic() {
  if (box) return;
  box = document.createElement('div'); box.id = 'snMusic';
  box.style.cssText = 'position:fixed;bottom:calc(8% + 8px);width:200px;height:200px;z-index:50;left:-9999px;opacity:0;border-radius:10px;overflow:hidden;border:1px solid rgba(255,217,120,.6)';
  const host = document.createElement('div'); box.appendChild(host); document.body.appendChild(box);
  const create = () => {
    const YT = (window as any).YT;
    player = new YT.Player(host, {
      width: '200', height: '200', videoId: VIDEO,
      playerVars: { start: START, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
      events: {
        onReady: () => { ready = true; if (wanted && !failed) start(); },
        onError: () => { failed = true; show(false); },
      },
    });
  };
  const w = window as any;
  if (w.YT?.Player) { create(); return; }
  const prev = w.onYouTubeIframeAPIReady;
  w.onYouTubeIframeAPIReady = () => { prev?.(); create(); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
  s.onerror = () => { box?.remove(); box = null; s.remove(); }; // ออฟไลน์/ถูกบล็อก: ครั้งหน้าลองใหม่
  document.head.appendChild(s);
}

function start() {
  if (failed) return;
  try { player.setVolume(volume()); player.seekTo(START, true); player.playVideo(); show(true); } catch { /* ใช้เสียงสำรอง */ }
}

export function playCutsceneMusic() {
  wanted = true; preloadMusic();
  if (ready) start();
  clearTimeout(fallbackTimer);
  // ถ้าเบราว์เซอร์บล็อกการเล่นอัตโนมัติ ให้ใช้เสียงสังเคราะห์ของเกมแทน
  fallbackTimer = window.setTimeout(() => {
    let state = -9; try { state = player?.getPlayerState?.() ?? -9; } catch { /* */ }
    if (wanted && state !== 1 && state !== 3) { sfx('ult'); sfx('levelup'); }
  }, 1500);
}
export function pauseCutsceneMusic(paused: boolean) {
  if (!wanted || !ready) return;
  try { if (paused) player.pauseVideo(); else player.playVideo(); } catch { /* */ }
}
export function stopCutsceneMusic() {
  if (!wanted) return;
  wanted = false; clearTimeout(fallbackTimer);
  try { if (ready) player.pauseVideo(); } catch { /* */ }
  show(false);
}
