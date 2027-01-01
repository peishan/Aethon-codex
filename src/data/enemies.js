// Enemy and boss generation. Stats are derived from level and kind so the whole game can be tuned in one place.
import { levelSpan } from '../engine/progress.js';

export const KINDS = {
  minion: { hp: 1,   atk: 1,    def: 1,    xp: 1,    gold: 1 },
  elite:  { hp: 1.9, atk: 1.25, def: 1.1,  xp: 2.2,  gold: 2.5 },
  boss:   { hp: 4.2, atk: 1.6,  def: 1.15, xp: 0,    gold: 0, heavyEvery: 3 }
};

export function scaleStats(level, kind = 'minion') {
  const k = KINDS[kind];
  return {
    hp: Math.round((45 + 22 * level) * k.hp),
    mp: 0,
    atk: Math.round((40 + 3.4 * level) * k.atk),
    def: Math.round((26 + 1.8 * level) * k.def),
    mag: Math.round((40 + 3.4 * level) * k.atk),
    spd: Math.round(40 + 1.1 * level)
  };
}

export function makeEnemy({ id, name, icon = '👾', level, kind = 'minion', art = null }) {
  const k = KINDS[kind];
  return {
    id, name, icon, level, kind, art,
    stats: scaleStats(level, kind),
    xp: Math.round(levelSpan(level) * 0.16 * k.xp),
    gold: Math.round((6 + level * 2.2) * k.gold),
    heavyEvery: k.heavyEvery || 0
  };
}

// ----- hunting grounds -----
// Zone names come from the map art in the Daybreak repo; the creatures are generic placeholders to rename.
export const ZONES = [
  { id: 'starting-lands',  name: 'The Starting Lands',  min: 1,  max: 14, art: 'assets/maps/starting-lands.jpg',
    text: 'Quiet roads and old ruins near where it began.',
    foes: [['Static Wisp', '✨'], ['Moss Hound', '🐺'], ['Ruin Crawler', '🕷️']], elite: ['Hollow Sentry', '🗿'] },
  { id: 'verdant-reach',   name: 'The Verdant Reach',   min: 10, max: 28, art: 'assets/maps/verdant-reach.jpg',
    text: 'Overgrown forests where the whispering never quite stops.',
    foes: [['Thorn Stalker', '🌿'], ['Whisper Moth', '🦋'], ['Bark Brute', '🌳']], elite: ['Rotwood Elder', '🪵'] },
  { id: 'arcane-ascent',   name: 'The Arcane Ascent',   min: 24, max: 40, art: 'assets/maps/arcane-ascent.jpg',
    text: 'Stairways of old magic that no longer remember their purpose.',
    foes: [['Spell Remnant', '🔮'], ['Glass Sentinel', '🪞'], ['Echo Wisp', '💠']], elite: ['Runebound Warden', '📿'] },
  { id: 'elemental-wars',  name: 'The Elemental Wars',  min: 36, max: 52, art: 'assets/maps/elemental-wars.jpg',
    text: 'A battlefield where the weather picked sides.',
    foes: [['Cinder Fiend', '🔥'], ['Tide Reaver', '🌊'], ['Storm Husk', '⚡']], elite: ['Warbound Elemental', '🌪️'] },
  { id: 'aftermath-roads', name: 'The Aftermath Roads', min: 48, max: 70, art: 'assets/maps/aftermath-roads.jpg',
    text: 'Long roads after the worst has already happened.',
    foes: [['Unmended Shade', '🌫️'], ['Salt Wraith', '🧂'], ['Ledger Ghost', '📜']], elite: ['Unclocked Foreman', '⚙️'] }
];

export const zoneById = (id) => ZONES.find((z) => z.id === id);
export const unlockedZones = (level) => ZONES.filter((z) => level >= z.min);

// Builds an encounter for a zone near the party's level. `rng` returns [0,1).
export function zoneEncounter(zone, partyLevel, rng) {
  const level = Math.max(zone.min, Math.min(zone.max, partyLevel + Math.floor(rng() * 3) - 1));
  const roll = rng();
  const pick = () => zone.foes[Math.floor(rng() * zone.foes.length)];
  if (roll < 0.18) { const [name, icon] = zone.elite; return [makeEnemy({ id: slug(name), name, icon, level: level + 1, kind: 'elite' })]; }
  const n = roll < 0.55 ? 1 : roll < 0.9 ? 2 : 3;
  return Array.from({ length: n }, () => { const [name, icon] = pick(); return makeEnemy({ id: slug(name), name, icon, level }); });
}

// Boss strength by chapter level. The party's power does not grow evenly (new members join at set chapters, the
// level curve flattens), so a flat formula swings from too easy to too hard. These points were fitted with
// tools/balance-sim.mjs so a party at the required level wins roughly 70-90% of the time throughout.
export const BOSS_EASE = [[1, 1.22], [12, 1.16], [16, 1.12], [20, 1.04], [26, 1.04], [30, 1.0], [35, 0.88], [40, 0.83], [45, 0.84], [50, 0.86], [57, 0.85], [70, 0.85]];
export function bossEase(level) {
  const t = BOSS_EASE;
  if (level <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (level <= t[i][0]) { const [a, fa] = t[i - 1], [b, fb] = t[i]; return fa + (fb - fa) * (level - a) / (b - a); }
  }
  return t[t.length - 1][1];
}

// Bosses grow with the number of fighters beyond four, so a party of seven (San, Soel and Joel plus four
// companions) meets a tougher boss than a party of four.
// Eliz and Soel cannot be reduced below 1 HP, which makes every fight easier; bosses are scaled up to match.
export const UNDYING_EASE = [[1, 1.3], [30, 1.3], [38, 1.12], [60, 1.08]];
function undyingFactor(level) {
  const t = UNDYING_EASE;
  if (level <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (level <= t[i][0]) { const [a, fa] = t[i - 1], [b, fb] = t[i]; return fa + (fb - fa) * (level - a) / (b - a); }
  return t[t.length - 1][1];
}
export const PARTY_SCALE = { hp: 1.0, atk: 0.75 };
export function bossFor(chapterEntry, partySize = 4) {
  const name = chapterEntry.boss;
  const level = chapterEntry.level + 1;
  const boss = makeEnemy({ id: slug(name), name, icon: '👁️', level, kind: 'boss', art: `assets/bosses/${bossArtKey(name)}.jpg` });
  const f = bossEase(chapterEntry.level) * undyingFactor(chapterEntry.level);
  const extra = Math.max(1, partySize / 4);
  boss.stats.hp = Math.round(boss.stats.hp * f * Math.pow(extra, PARTY_SCALE.hp));
  for (const k of ['atk', 'mag']) boss.stats[k] = Math.round(boss.stats[k] * f * Math.pow(extra, PARTY_SCALE.atk));
  return boss;
}

// "Skarrowyn, the Split Horizon" -> skarrowyn, "The Foreman" -> theforeman. Matches the file names in assets/bosses/.
const ART_ALIASES = { robinc: 'robin', theplanarch: 'thenexusplanarch' };
export function bossArtKey(name) {
  const key = String(name).split(',')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
  return ART_ALIASES[key] || key;
}

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
