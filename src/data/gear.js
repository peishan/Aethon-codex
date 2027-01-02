// Story-linked gear. Each item unlocks when the story reaches its chapter (see gearReached in engine/gear.js) and is
// sold by a trader who is part of that stretch of the story. Bonuses are flat and deliberately modest: the bosses are
// tuned for a party with no gear (tools/balance-sim.mjs), so gear is a cushion, not a requirement.
export const SLOTS = { weapon: 'Weapon', armor: 'Armour', charm: 'Charm' };

export const VENDORS = {
  codex: { id: 'codex', name: 'Codex Supply', icon: '📦', from: 1,
    text: 'The Codex keeps a store of its own: whatever the world has decided you are allowed to carry.' },
  jorvin: { id: 'jorvin', name: "Jorvin's Workshop", icon: '🔧', from: 76,
    text: 'Jorvin arrived before you and has been repairing whatever washes up. He builds weapons and armour from salvage.' },
  zul: { id: 'zul', name: "Zul's Crossing Cart", icon: '🛒', from: 76,
    text: 'Zul moves people and goods between zones. Whatever crossed with them ends up on the cart.' }
};

// [id, name, slot, vendor, unlock chapter, tier, flavour]
const RAW = [
  ['rainworn_blade',   'Rain-Worn Blade',      'weapon', 'codex',  1, 1, 'Still smells of the first night.'],
  ['summoning_coat',   'Summoning Coat',       'armor',  'codex',  1, 1, 'It arrived with you.'],
  ['kittens_bell',     "Kitten's Bell",        'charm',  'codex',  1, 1, 'Soel will not let anyone else touch it.'],
  ['sisterblade_copy', 'Sisterblade Copy',     'weapon', 'codex', 16, 2, 'A careful copy of the blade that came back.'],
  ['reach_mail',       'Mail of the Reach',    'armor',  'codex', 16, 2, 'Made for the long road east.'],
  ['reach_compass',    'Reach Compass',        'charm',  'codex', 16, 2, 'Points at the next unfinished thing.'],
  ['starglass_staff',  'Starglass Staff',      'weapon', 'codex', 31, 3, 'Cut from the threshold itself.'],
  ['threshold_robe',   'Threshold Robe',       'armor',  'codex', 31, 3, 'Light enough to forget you are wearing it.'],
  ['astral_thread',    'Astral Thread',        'charm',  'codex', 31, 3, 'Tied around a wrist, it hums.'],
  ['waiting_blade',    'Waiting Blade',        'weapon', 'codex', 46, 4, 'It has waited longer than you have.'],
  ['menders_coat',     "Mender's Coat",        'armor',  'codex', 46, 4, 'Patched by everyone who ever wore it.'],
  ['unsent_letter',    'Unsent Letter',        'charm',  'codex', 46, 4, 'Carried, not delivered. Yet.'],
  ['pacers_longblade', "Pacer's Longblade",    'weapon', 'codex', 61, 5, 'Made for the pace of tomorrow.'],
  ['daybreak_plate',   'Daybreak Plate',       'armor',  'codex', 61, 5, 'Warm to the touch at dawn.'],
  ['tomorrow_ring',    "Tomorrow's Ring",      'charm',  'codex', 61, 5, 'It does not promise. It only stays.'],
  ['charge_blade',     'Charge-Forged Blade',  'weapon', 'jorvin', 76, 6, 'Jorvin rebuilt it three times before he liked it.'],
  ['salvaged_aegis',   'Salvaged Aegis',       'armor',  'jorvin', 76, 6, 'Somebody else\u2019s shield, made better.'],
  ['transporters_stone','Transporter\u2019s Waystone','charm','zul', 76, 6, 'Zul swears it has crossed more than once.'],
  ['frostspire_edge',  'Frostspire Edge',      'weapon', 'jorvin', 91, 7, 'Quenched in snowmelt from the Call.'],
  ['frostspire_mail',  'Frostspire Mail',      'armor',  'jorvin', 91, 7, 'Cold outside. Warm where it counts.'],
  ['crossing_token',   'Crossing Token',       'charm',  'zul',    91, 7, 'Good for one crossing. Nobody has used one yet.'],
  ['held_line_blade',  'Held-Line Blade',      'weapon', 'jorvin', 107, 8, 'It does not ask you to hold alone.'],
  ['seamwoven_coat',   'Seam-Woven Coat',      'armor',  'jorvin', 107, 8, 'Stitched where two things are sewn together.'],
  ['latch_charm',      'Latch Charm',          'charm',  'zul',    107, 8, 'Cool, a little rough, exactly the right height.']
];

const PRICE = { weapon: [80, 200, 420, 720, 1150, 1750, 2500, 3500], armor: [70, 180, 380, 650, 1050, 1600, 2300, 3200], charm: [55, 140, 300, 520, 850, 1300, 1900, 2700] };
function bonus(slot, t) {
  if (slot === 'weapon') return { atk: Math.round(2 + 2.2 * t), mag: Math.round(2 + 2.2 * t) };
  if (slot === 'armor') return { def: Math.round(2 + 2.2 * t), hp: Math.round(6 + 7 * t) };
  return { spd: Math.ceil(t / 2), mp: Math.round(3 + 3 * t), hp: Math.round(4 * t) };
}

export const GEAR = Object.fromEntries(RAW.map(([id, name, slot, vendor, chapter, tier, text]) =>
  [id, { id, name, slot, vendor, chapter, tier, text, price: PRICE[slot][tier - 1], bonus: bonus(slot, tier) }]));
export const GEAR_LIST = Object.values(GEAR);

export const bonusText = (b) => Object.entries(b).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(' ');
