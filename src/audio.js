// Background music, taken from Legends of Daybreak v2. Loaded one track at a time (never pre-cached),
// faded between scenes, and started only after the first tap because browsers block autoplay.
const ON_KEY = 'aethon_music_on', VOL_KEY = 'aethon_music_vol';
const FILES = {
  story: 'story', huntA: 'hunt-a', huntB: 'hunt-b',
  boss: 'boss', raid: 'boss-raid', abyss: 'boss-abyss', dragon: 'boss-dragon', siege: 'boss-siege'
};

export const musicOn = () => localStorage.getItem(ON_KEY) !== 'false';
export const musicVolume = () => { const v = parseFloat(localStorage.getItem(VOL_KEY)); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5; };

// Which track suits a boss: dragons, the siege-like finales, the deep late game, then the rest by level.
export function bossTrack(entry) {
  const name = (entry.boss || '').toLowerCase();
  if (/dragon/.test(name)) return 'dragon';
  if (/last guard|last vigil|fracture|splinter|siege/.test(name)) return 'siege';
  if (entry.level >= 40) return 'abyss';
  if (entry.level >= 20) return 'raid';
  return 'boss';
}

let el = null, want = null, current = null, fade = null, unlocked = false;

function ramp(to, done) {
  clearInterval(fade);
  fade = setInterval(() => {
    const d = to - el.volume;
    if (Math.abs(d) < 0.04) { el.volume = to; clearInterval(fade); done && done(); } else el.volume = Math.min(1, Math.max(0, el.volume + Math.sign(d) * 0.05));
  }, 60);
}

function start() {
  if (!want || !musicOn() || !unlocked) return;
  if (!el) { el = new Audio(); el.loop = true; el.volume = 0; }
  if (current === want && !el.paused) { ramp(musicVolume()); return; }
  const go = () => {
    current = want;
    el.src = `assets/audio/${FILES[want]}.mp3`;
    el.volume = 0;
    el.play().then(() => ramp(musicVolume())).catch(() => {});
  };
  if (!el.paused && el.volume > 0.02) ramp(0, go); else go();
}

// A track key (see FILES), or null for silence.
export function playMusic(key) {
  want = key;
  if (!key) { if (el) ramp(0, () => el.pause()); current = null; return; }
  start();
}

export function setMusicOn(on) {
  localStorage.setItem(ON_KEY, String(on));
  if (on) start(); else if (el) ramp(0, () => el.pause());
}
export function setMusicVolume(v) {
  localStorage.setItem(VOL_KEY, String(v));
  if (el && musicOn()) { clearInterval(fade); el.volume = v; }
}

// Scene -> track. Hunts alternate between two tracks; everything outside a fight uses the story track.
let huntFlip = 0;
export function musicForView(app) {
  if (app.view === 'battle' && app.battle) {
    const ctx = app.battle.ctx;
    if (ctx.kind === 'boss') return bossTrack(ctx.entry);
    if (app.battle.musicKey) return app.battle.musicKey;
    return (app.battle.musicKey = (huntFlip++ % 2) ? 'huntB' : 'huntA');
  }
  return 'story';
}

export function initAudio() {
  const unlock = () => { unlocked = true; start(); };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  document.addEventListener('visibilitychange', () => { if (!el) return; if (document.hidden) el.pause(); else if (musicOn() && want && unlocked) el.play().catch(() => {}); });
}
