// ระบบเสียงสังเคราะห์ด้วย Web Audio API (ไม่ใช้ไฟล์ภายนอก)
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let vol = 0.7;
let musicOn = true;
let ambient: { stop: () => void } | null = null;
let portalGain: GainNode | null = null;
let ambientMode = '';

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = vol; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(comp);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.35 : 0; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (ambientMode) setAmbient(ambientMode, true);
  } catch { ctx = null; }
}
export function setVolume(v: number) { vol = v; if (master) master.gain.value = v; }
export function setMusic(on: boolean) { musicOn = on; if (musicBus && ctx) musicBus.gain.setTargetAtTime(on ? 0.35 : 0, ctx.currentTime, 0.2); }

function noise(dur: number, f0: number, f1: number, q: number, g: number, type: BiquadFilterType = 'bandpass', delay = 0) {
  if (!ctx || !sfxBus || !noiseBuf) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + dur * 0.15); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(gn); gn.connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function tone(freq: number, dur: number, g: number, type: OscillatorType = 'sine', f1?: number, delay = 0, bus?: AudioNode) {
  if (!ctx || !sfxBus) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn); gn.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.05);
}

export function sfx(name: string) {
  if (!ctx) return;
  switch (name) {
    case 'swing': noise(0.22, 1200, 3800, 1.2, 0.5); break;
    case 'swing2': noise(0.28, 900, 3000, 1, 0.6); tone(220, 0.2, 0.1, 'sawtooth', 120); break;
    case 'heavy': noise(0.4, 500, 2400, 0.8, 0.8); tone(110, 0.35, 0.25, 'sawtooth', 50); break;
    case 'hit': noise(0.12, 2500, 600, 1.5, 0.7); tone(180, 0.12, 0.35, 'square', 70); tone(900, 0.07, 0.12, 'triangle', 400); break;
    case 'crit': noise(0.18, 4000, 800, 1.2, 0.8); tone(1400, 0.25, 0.2, 'triangle', 500); tone(120, 0.25, 0.4, 'square', 40); break;
    case 'hurt': noise(0.2, 1500, 300, 1, 0.6, 'lowpass'); tone(140, 0.25, 0.3, 'sawtooth', 60); break;
    case 'block': tone(520, 0.15, 0.3, 'square', 380); noise(0.1, 4000, 2000, 2, 0.5); break;
    case 'parry': tone(1800, 0.5, 0.3, 'sine'); tone(2700, 0.4, 0.15, 'sine'); noise(0.12, 6000, 3000, 2, 0.7); break;
    case 'dodge': noise(0.3, 400, 1600, 0.7, 0.4, 'bandpass'); break;
    case 'jump': tone(200, 0.12, 0.12, 'sine', 380); break;
    case 'land': noise(0.15, 300, 100, 0.8, 0.4, 'lowpass'); break;
    case 'step': noise(0.06, 700, 300, 1, 0.12, 'lowpass'); break;
    case 'draw': noise(0.35, 2000, 6000, 3, 0.45); tone(1500, 0.3, 0.08, 'triangle', 2400); break;
    case 'sheathe': noise(0.3, 5000, 1800, 3, 0.4); tone(600, 0.1, 0.12, 'square', 300, 0.25); break;
    case 'pickup': tone(660, 0.1, 0.2, 'triangle'); tone(990, 0.14, 0.2, 'triangle', undefined, 0.07); break;
    case 'legend': [523, 659, 784, 1046, 1318].forEach((f, i) => { tone(f, 0.6, 0.18, 'triangle', undefined, i * 0.09); tone(f * 2, 0.5, 0.06, 'sine', undefined, i * 0.09); }); break;
    case 'coin': tone(1300, 0.08, 0.15, 'square'); tone(1750, 0.18, 0.15, 'square', undefined, 0.07); break;
    case 'levelup': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 0.22, 'triangle', undefined, i * 0.1)); break;
    case 'skill': noise(0.5, 800, 5000, 1, 0.7); tone(300, 0.5, 0.2, 'sawtooth', 900); break;
    case 'rush': noise(0.35, 3000, 500, 0.8, 0.7); tone(900, 0.3, 0.2, 'sawtooth', 200); break;
    case 'tempest': for (let i = 0; i < 6; i++) noise(0.16, 1200, 3600, 1.2, 0.5, 'bandpass', i * 0.18); break;
    case 'ult': noise(1.2, 200, 6000, 0.6, 0.8); tone(80, 1.2, 0.5, 'sawtooth', 400); tone(1200, 1, 0.2, 'sine', 3000); break;
    case 'boom': noise(0.9, 800, 60, 0.5, 1, 'lowpass'); tone(90, 0.7, 0.6, 'sine', 30); break;
    case 'slam': noise(0.5, 400, 60, 0.6, 1, 'lowpass'); tone(70, 0.5, 0.6, 'sine', 30); break;
    case 'thunder': noise(0.5, 6000, 300, 0.4, 0.9); tone(60, 0.5, 0.4, 'sawtooth', 30); break;
    case 'arrow': noise(0.2, 2000, 5000, 2, 0.3); tone(400, 0.15, 0.1, 'sawtooth', 900); break;
    case 'windup': tone(300, 0.3, 0.07, 'sawtooth', 600); break;
    case 'die': tone(300, 0.6, 0.3, 'sawtooth', 50); noise(0.5, 1500, 200, 0.8, 0.5, 'lowpass'); break;
    case 'door': noise(1.2, 150, 80, 0.5, 0.8, 'lowpass'); tone(55, 1.2, 0.35, 'sawtooth', 40); break;
    case 'clear': [523, 784, 1046].forEach((f, i) => tone(f, 0.7, 0.2, 'triangle', undefined, i * 0.12)); break;
    case 'ui': tone(880, 0.05, 0.1, 'triangle'); break;
    case 'click': tone(500, 0.06, 0.12, 'square', 700); break;
    case 'portal': tone(120, 1.5, 0.3, 'sawtooth', 700); noise(1.4, 300, 5000, 0.6, 0.6); break;
    case 'potion': tone(500, 0.25, 0.2, 'sine', 900); tone(700, 0.25, 0.15, 'sine', 1100, 0.1); break;
    case 'trap': noise(0.2, 3000, 800, 1, 0.5); tone(200, 0.1, 0.2, 'square', 100); break;
    case 'enh': tone(300, 0.5, 0.25, 'square', 1200); noise(0.4, 1000, 6000, 1, 0.5); break;
    case 'fail': tone(300, 0.4, 0.3, 'sawtooth', 80); break;
    case 'bossroar': tone(70, 1.4, 0.5, 'sawtooth', 40); noise(1.2, 300, 80, 0.7, 0.8, 'lowpass'); break;
  }
}

export function setAmbient(mode: string, force = false) {
  ambientMode = mode;
  if (!ctx || !musicBus) return;
  if (!force && mode === ambient_mode_current) return;
  ambient_mode_current = mode;
  if (ambient) ambient.stop();
  const c = ctx; const nodes: AudioNode[] = []; const oscs: OscillatorNode[] = [];
  const out = c.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(1, c.currentTime, 1.5); out.connect(musicBus);
  const root = mode === 'lobby' ? 98 : mode === 'boss' ? 55 : 73.4;
  const chord = mode === 'lobby' ? [1, 1.2, 1.5, 2, 2.4] : mode === 'boss' ? [1, 1.06, 1.5, 2, 3] : [1, 1.2, 1.5, 1.8, 2.4];
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mode === 'boss' ? 1400 : 800; lp.connect(out);
  chord.forEach((m, i) => {
    const o = c.createOscillator(); o.type = i % 2 ? 'sawtooth' : 'triangle'; o.frequency.value = root * m; o.detune.value = (i - 2) * 6;
    const g = c.createGain(); g.gain.value = 0.05;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.05 + i * 0.03; const lg = c.createGain(); lg.gain.value = 0.03; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    o.connect(g); g.connect(lp); o.start(); oscs.push(o, lfo); nodes.push(g, lg);
  });
  // เสียงเรียกเตาไฟ/ลม
  const ns = c.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
  const nf = c.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = mode === 'lobby' ? 500 : 300; const ng = c.createGain(); ng.gain.value = 0.05;
  ns.connect(nf); nf.connect(ng); ng.connect(out); ns.start();
  // แพดพอร์ทัล
  if (mode === 'lobby') {
    const po = c.createOscillator(); po.type = 'sine'; po.frequency.value = 220; const pg = c.createGain(); pg.gain.value = 0; po.connect(pg); pg.connect(out); po.start();
    const po2 = c.createOscillator(); po2.type = 'sine'; po2.frequency.value = 223; po2.connect(pg); po2.start(); oscs.push(po, po2); portalGain = pg;
  } else portalGain = null;
  // อาร์เปจจิโอช้าๆ
  let alive = true;
  const arp = () => {
    if (!alive) return;
    const sc = mode === 'lobby' ? [0, 3, 7, 10, 12, 7] : [0, 1, 7, 8, 12, 5];
    const n = root * 4 * Math.pow(2, sc[Math.floor(Math.random() * sc.length)] / 12);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = n; const g = c.createGain(); const t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 2.3);
    setTimeout(arp, mode === 'boss' ? 700 : 1600 + Math.random() * 1800);
  };
  setTimeout(arp, 500);
  ambient = {
    stop: () => {
      alive = false; out.gain.setTargetAtTime(0, c.currentTime, 0.3);
      setTimeout(() => { oscs.forEach((o) => { try { o.stop(); } catch { /* */ } }); try { ns.stop(); } catch { /* */ } out.disconnect(); }, 1200);
    },
  };
}
let ambient_mode_current = '';
export function setPortalHum(v: number) { if (portalGain && ctx) portalGain.gain.setTargetAtTime(v * 0.05, ctx.currentTime, 0.2); }
export function stopAmbient() { if (ambient) ambient.stop(); ambient = null; ambient_mode_current = ''; }
