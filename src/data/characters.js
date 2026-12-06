// The cast. Stats are level-1 values; growth per level is in engine/progress.js.
export const CHARACTERS = {
  san:      { id: 'san',      name: 'San',      role: 'Sorcerer',   icon: '🔮', portrait: 'assets/portraits/san.jpg',
              stats: { hp: 80,  mp: 100, atk: 45, def: 40, mag: 85, spd: 60 }, skills: ['firebolt', 'mend_memory'] },
  joel:     { id: 'joel',     name: 'Joel',     role: 'Paladin',    icon: '⚔️', portrait: 'assets/portraits/joel.jpg',
              stats: { hp: 120, mp: 60,  atk: 70, def: 85, mag: 35, spd: 45 }, skills: ['shield_bash', 'oath_ward'] },
  aisyah:   { id: 'aisyah',   name: 'Aisyah',   role: 'Rogue',      icon: '🗡️', portrait: 'assets/portraits/aisyah.jpg',
              stats: { hp: 70,  mp: 50,  atk: 80, def: 40, mag: 30, spd: 90 }, skills: ['sneak_attack', 'poison_blade'] },
  eliz:     { id: 'eliz',     name: 'Eliz',     role: 'Healer',     icon: '💚', portrait: 'assets/portraits/eliz.jpg',
              stats: { hp: 65,  mp: 120, atk: 25, def: 45, mag: 80, spd: 50 }, skills: ['heal', 'purify'] },
  mezstorm: { id: 'mezstorm', name: 'Mezstorm', role: 'Storm Mage', icon: '⚡', portrait: 'assets/portraits/mezstorm.jpg',
              stats: { hp: 75,  mp: 110, atk: 40, def: 35, mag: 90, spd: 70 }, skills: ['lightning_bolt', 'thunderclap'] },
  senedra:  { id: 'senedra',  name: 'Senedra',  role: 'Scout',      icon: '🏹', portrait: 'assets/portraits/senedra.jpg',
              stats: { hp: 70,  mp: 55,  atk: 65, def: 40, mag: 35, spd: 85 }, skills: ['precision_shot', 'reveal_weakness'] },
  zaki:     { id: 'zaki',     name: 'Zaki',     role: 'Fighter',    icon: '🪓', portrait: 'assets/portraits/zaki.jpg',
              stats: { hp: 110, mp: 45,  atk: 85, def: 60, mag: 20, spd: 55 }, skills: ['power_strike', 'battle_cry'] },
  aldric:   { id: 'aldric',   name: 'Ser Aldric',  role: 'Knight',   icon: '🛡️', portrait: 'assets/portraits/seraldric.jpg',
              stats: { hp: 105, mp: 50,  atk: 78, def: 80, mag: 30, spd: 55 }, skills: ['lance_strike', 'hold_the_line'] },
  wren:     { id: 'wren',     name: 'Sister Wren', role: 'Devout',  icon: '🕯️', portrait: 'assets/portraits/sisterwren.jpg',
              stats: { hp: 72,  mp: 100, atk: 30, def: 45, mag: 75, spd: 50 }, skills: ['censer_mend', 'quiet_conviction'] },
  soel:     { id: 'soel',     name: 'Soel',     role: 'Companion',  icon: '🌸', portrait: 'assets/portraits/soel.jpg',
              stats: { hp: 60,  mp: 90,  atk: 30, def: 35, mag: 70, spd: 65 }, skills: ['comfort', 'inspire'] }
};

// kind: damage | heal | guard | weaken | boost. power multiplies the stat named in `stat`.
export const SKILLS = {
  firebolt:        { name: 'Firebolt',        cost: 10, kind: 'damage', stat: 'mag', power: 1.3, target: 'enemy', text: 'A bolt of memory-fire.' },
  mend_memory:     { name: 'Mend Memory',     cost: 14, kind: 'heal',   stat: 'mag', power: 0.9, target: 'ally',  text: 'Stitch a wound back with something remembered.' },
  shield_bash:     { name: 'Shield Bash',     cost: 8,  kind: 'damage', stat: 'atk', power: 1.2, target: 'enemy', text: 'A heavy, honest blow.' },
  oath_ward:       { name: 'Oath Ward',       cost: 12, kind: 'guard',  stat: 'def', power: 1,   target: 'ally',  text: 'Take the blow meant for someone else.' },
  sneak_attack:    { name: 'Sneak Attack',    cost: 8,  kind: 'damage', stat: 'atk', power: 1.5, target: 'enemy', text: 'Strongest against a foe already hurt.' },
  poison_blade:    { name: 'Poison Blade',    cost: 10, kind: 'damage', stat: 'atk', power: 1.1, target: 'enemy', text: 'A cut that keeps working.' },
  heal:            { name: 'Heal',            cost: 12, kind: 'heal',   stat: 'mag', power: 1.2, target: 'ally',  text: 'Warm, patient light.' },
  purify:          { name: 'Purify',          cost: 10, kind: 'heal',   stat: 'mag', power: 0.7, target: 'ally',  text: 'A smaller mend that costs little.' },
  lightning_bolt:  { name: 'Lightning Bolt',  cost: 12, kind: 'damage', stat: 'mag', power: 1.4, target: 'enemy', text: 'Weather, aimed.' },
  thunderclap:     { name: 'Thunderclap',     cost: 10, kind: 'weaken', stat: 'mag', power: 0.8, target: 'enemy', text: 'Damages and rattles the foe.' },
  precision_shot:  { name: 'Precision Shot',  cost: 8,  kind: 'damage', stat: 'atk', power: 1.3, target: 'enemy', text: 'One arrow, no waste.' },
  reveal_weakness: { name: 'Reveal Weakness', cost: 8,  kind: 'weaken', stat: 'atk', power: 0.5, target: 'enemy', text: 'Finds the gap and lowers the foe\'s guard.' },
  power_strike:    { name: 'Power Strike',    cost: 8,  kind: 'damage', stat: 'atk', power: 1.5, target: 'enemy', text: 'Everything behind one swing.' },
  battle_cry:      { name: 'Battle Cry',      cost: 10, kind: 'boost',  stat: 'atk', power: 1,   target: 'ally',  text: 'Raises an ally\'s attack for the fight.' },
  comfort:         { name: 'Comfort',         cost: 10, kind: 'heal',   stat: 'mag', power: 0.9, target: 'ally',  text: 'Small, steady, present.' },
  lance_strike:    { name: 'Lance Strike',    cost: 8,  kind: 'damage', stat: 'atk', power: 1.4, target: 'enemy', text: 'A disciplined thrust.' },
  hold_the_line:   { name: 'Hold the Line',   cost: 12, kind: 'guard',  stat: 'def', power: 1,   target: 'ally',  text: 'Stand between an ally and the blow.' },
  censer_mend:     { name: 'Censer Mend',     cost: 12, kind: 'heal',   stat: 'mag', power: 1.1, target: 'ally',  text: 'Warm smoke and a steady hand.' },
  quiet_conviction:{ name: 'Quiet Conviction',cost: 10, kind: 'damage', stat: 'mag', power: 1.2, target: 'enemy', text: 'Faith as a weapon, swung without hurry.' },
  inspire:         { name: 'Inspire',         cost: 12, kind: 'boost',  stat: 'mag', power: 1,   target: 'ally',  text: 'Raises an ally\'s attack for the fight.' }
};

// Items scale with the target's maximum so they stay useful at every level. price is the shop price in gold.
export const ITEMS = {
  tonic:  { id: 'tonic',  name: 'Tonic',  text: 'Restores 35% of max HP.', healPct: 0.35, price: 40 },
  ether:  { id: 'ether',  name: 'Ether',  text: 'Restores 35% of max MP.', mpPct: 0.35, price: 55 },
  elixir: { id: 'elixir', name: 'Elixir', text: 'Fully restores HP and MP.', healPct: 1, mpPct: 1, price: 220 }
};


// Portraits exist for the party and a few story characters. Anyone else just gets a name label.
const PORTRAIT_FILES = new Set(['san', 'joel', 'aisyah', 'eliz', 'mezstorm', 'senedra', 'zaki', 'soel', 'seraldric', 'sisterwren',
  'mimi', 'kwliang', 'iris', 'jovie', 'draa', 'renn']);
export function portraitFor(name) {
  const key = String(name).toLowerCase().replace(/[^a-z]/g, '');
  return PORTRAIT_FILES.has(key) ? `assets/portraits/${key}.jpg` : null;
}
export const PORTRAIT_KEYS = PORTRAIT_FILES;
