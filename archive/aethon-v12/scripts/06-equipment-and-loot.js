
/* ============================================================
   CODEX EQUIPMENT FOUNDATION — v12.0
   Phase 1: equipment definitions + compatibility only.
   No loot, traders, inventory mutation, or battle-stat changes.
   ============================================================ */
const CODEX_EQUIPMENT_SLOTS = ['weapon','armor','accessory'];
const CODEX_EQUIPMENT_RULES = {
  san:{weapon:['san_focus'],armor:['caster'],accessory:['any']},
  mezstorm:{weapon:['mezstorm_focus'],armor:['caster'],accessory:['any']},
  eliz:{weapon:['eliz_focus'],armor:['caster'],accessory:['any']},
  joel:{weapon:['sword_shield'],armor:['heavy'],accessory:['any']},
  zaki:{weapon:['two_handed_sword'],armor:['heavy'],accessory:['any']},
  aisyah:{weapon:['twin_blades'],armor:['light'],accessory:['any']},
  senedra:{weapon:['bow'],armor:['light'],accessory:['any']},
  aldric:{weapon:['knight_lance'],armor:['heavy'],accessory:['any']},
  wren:{weapon:['wren_censer'],armor:['caster'],accessory:['any']}
};
const CODEX_EQUIPMENT = [
  {id:'san_focus_basic',name:'Aether Focus',slot:'weapon',family:'san_focus',owner:'san',atk:1,magic:1},
  {id:'mez_focus_basic',name:'Storm Focus',slot:'weapon',family:'mezstorm_focus',owner:'mezstorm',atk:1,magic:1},
  {id:'eliz_focus_basic',name:'Healer’s Focus',slot:'weapon',family:'eliz_focus',owner:'eliz',atk:1,magic:1},
  {id:'joel_sword_basic',name:'Knight’s Sword',slot:'weapon',family:'sword_shield',owner:'joel',atk:1},
  {id:'joel_shield_basic',name:'Training Shield',slot:'accessory',family:'any',owner:'joel',defense:1},
  {id:'zaki_sword_basic',name:'Warblade',slot:'weapon',family:'two_handed_sword',owner:'zaki',atk:2},
  {id:'aisyah_blades_basic',name:'Sisterblades',slot:'weapon',family:'twin_blades',owner:'aisyah',atk:1},
  {id:'senedra_bow_basic',name:'Scout Bow',slot:'weapon',family:'bow',owner:'senedra',atk:1}
];
function codexCanEquip(characterId,item){
  if(!item||!characterId)return false;
  if(item.owner&&item.owner!==characterId)return false;
  const rule=CODEX_EQUIPMENT_RULES[characterId];
  return !!(rule&&rule[item.slot]&&
    (rule[item.slot].includes('any')||rule[item.slot].includes(item.family)));
}


/* ============================================================
   CODEX LOOT FOUNDATION — v12.1
   Phase 2: equipment can exist as loot.
   This phase does NOT equip items or alter combat stats.
   ============================================================ */
const CODEX_LOOT = {
  chest: [
    { id:'chest_light_armor_01', itemId:'trailweave_armor', name:'Trailweave Armor', slot:'armor', family:'light', owner:null, defense:2 },
    { id:'chest_accessory_01', itemId:'traveler_charm', name:'Traveler Charm', slot:'accessory', family:'any', owner:null, hp:3 }
  ],
  monster: [
    { id:'monster_caster_drop_01', itemId:'arcane_shard', name:'Arcane Shard', slot:'accessory', family:'any', owner:null, magic:1 },
    { id:'monster_light_drop_01', itemId:'scout_leather', name:'Scout Leather', slot:'armor', family:'light', owner:null, defense:1 }
  ],
  boss: [
    { id:'boss_heavy_drop_01', itemId:'guardian_plate', name:'Guardian Plate', slot:'armor', family:'heavy', owner:null, defense:4 },
    { id:'boss_san_drop_01', itemId:'memory_focus', name:'Memory Focus', slot:'weapon', family:'san_focus', owner:'san', magic:3 }
  ]
};

function getCodexLoot(type) {
  return (CODEX_LOOT[type] || []).map(item => ({...item}));
}

function addCodexLootToInventory(type, itemId) {
  const item = getCodexLoot(type).find(x => x.id === itemId);
  if (!item) return false;
  if (!Array.isArray(gameState.inventory)) gameState.inventory = [];
  gameState.inventory.push({...item});
  return true;
}


/* ============================================================
   CODEX INVENTORY FOUNDATION — v12.2
   Phase 3: loot acquisition.
   Existing save/battle systems are untouched.
   ============================================================ */
function codexEnsureEquipmentInventory() {
  if (!Array.isArray(gameState.codexEquipmentInventory)) {
    gameState.codexEquipmentInventory = [];
  }
  return gameState.codexEquipmentInventory;
}

function codexAcquireLoot(type, itemId) {
  const source = getCodexLoot(type);
  const item = source.find(x => x.id === itemId);
  if (!item) return null;

  const inventory = codexEnsureEquipmentInventory();
  const copy = {...item, acquiredFrom:type};
  inventory.push(copy);
  return copy;
}

function codexInventoryItems() {
  return codexEnsureEquipmentInventory();
}

function codexInventoryLabel(item) {
  return item ? item.name : 'Unknown Item';
}


/* ============================================================
   CODEX LOOT REWARD TEST — v12.3
   One boss reward is wired into the existing victory flow.
   ============================================================ */
const CODEX_BOSS_LOOT_BY_BOSS = {
  'Astral Devourer': [{'itemId': 'devourer_edge', 'name': 'Devourer Edge', 'slot': 'weapon', 'family': 'two_handed_sword', 'atk': 3}],
  'Infernal Tyrant': [{'itemId': 'infernal_guard', 'name': 'Infernal Guard', 'slot': 'armor', 'family': 'heavy', 'defense': 3}],
  'The Veilshaper': [{'itemId': 'veilshaper_focus', 'name': 'Veilshaper Focus', 'slot': 'weapon', 'family': 'mezstorm_focus', 'magic': 3}],
  'Abyssal Leviathan': [{'itemId': 'abyssal_focus', 'name': 'Abyssal Focus', 'slot': 'weapon', 'family': 'san_focus', 'magic': 3}]
};
function codexGetBossLoot(chapterId, bossName) {
  const name = String(bossName || '').trim();
  return (CODEX_BOSS_LOOT_BY_BOSS[name] || []).map(x => ({...x}));
}

function codexAwardBossLoot(chapterId, bossName) {
  const drops = codexGetBossLoot(chapterId, bossName);
  if (!drops.length) return [];

  const inventory = codexEnsureEquipmentInventory();
  const awarded = [];

  drops.forEach(item => {
    const key = 'boss-loot-' + String(bossName || chapterId) + '-' + item.itemId;
    if (inventory.some(x => x.codexRewardKey === key)) return;
    const copy = {...item, acquiredFrom:'boss', codexRewardKey:key};
    inventory.push(copy);
    awarded.push(copy);
  });

  return awarded;
}

function codexAwardTestBossReward() {
  // Retained as a harmless compatibility wrapper for old saves/code paths.
  return [];
}


/* ============================================================
   CODEX EQUIP / UNEQUIP — v12.5
   Phase 4: inventory items can be equipped to compatible party members.
   Combat stat integration is intentionally deferred.
   ============================================================ */
function codexEnsureEquipmentState() {
  if (!gameState.codexEquipment) gameState.codexEquipment = {};
  const core = ['san','joel','aisyah','mezstorm','eliz','senedra','zaki'];
  core.forEach(id => {
    if (!gameState.codexEquipment[id]) {
      gameState.codexEquipment[id] = { weapon:null, armor:null, accessory:null };
    }
  });
  return gameState.codexEquipment;
}

function codexEquipItem(inventoryIndex, characterId) {
  const inv = codexInventoryItems();
  const item = inv[inventoryIndex];
  if (!item || !codexCanEquip(characterId, item)) return false;

  const state = codexEnsureEquipmentState();
  const slot = item.slot;
  if (!state[characterId]) return false;

  // If another item occupies the slot, return it to inventory.
  const old = state[characterId][slot];
  if (old) inv.push({...old});

  state[characterId][slot] = {...item};
  inv.splice(inventoryIndex, 1);
  return true;
}

function codexUnequipItem(characterId, slot) {
  const state = codexEnsureEquipmentState();
  const current = state[characterId] && state[characterId][slot];
  if (!current) return false;

  codexInventoryItems().push({...current});
  state[characterId][slot] = null;
  return true;
}

function codexEquippedFor(characterId) {
  const state = codexEnsureEquipmentState();
  return state[characterId] || {weapon:null,armor:null,accessory:null};
}


/* ============================================================
   CODEX EQUIPMENT COMBAT STATS — v12.6
   Phase 5: equipped gear contributes to battle calculations.
   Simple additive bonuses only.
   ============================================================ */
function codexEquipmentBonus(characterId) {
  const e = codexEquippedFor(characterId);
  let atk = 0, magic = 0, defense = 0, hp = 0, mp = 0;
  [e.weapon, e.armor, e.accessory].forEach(item => {
    if (!item) return;
    atk += Number(item.atk || 0);
    magic += Number(item.magic || 0);
    defense += Number(item.defense || 0);
    hp += Number(item.hp || 0);
    mp += Number(item.mp || 0);
  });
  return {atk, magic, defense, hp, mp};
}

function codexEffectiveStats(characterId, baseStats) {
  const b = baseStats || {};
  const bonus = codexEquipmentBonus(characterId);
  const afflicted = codexAfflictionModifiers(characterId);
  return {
    ...b,
    atk: Number(b.atk || b.attack || 0) + bonus.atk,
    magic: Math.round((Number(b.magic || b.mag || 0) + bonus.magic) * afflicted.magMultiplier),
    defense: Math.round((Number(b.defense || b.def || b.ac || 0) + bonus.defense) * afflicted.defMultiplier),
    hp: Number(b.hp || 0) + bonus.hp,
    mp: Number(b.mp || 0) + bonus.mp
  };
}

function codexBattleCharacterStats(characterId, character) {
  const base = character && character.stats ? character.stats : {};
  return codexEffectiveStats(characterId, base);
}


/* ============================================================
   CODEX EQUIPMENT BATTLE BRIDGE — v12.7
   Phase 6: effective equipment stats are available to combat.
   The existing combat engine remains authoritative; this bridge
   provides additive gear bonuses for controlled integration.
   ============================================================ */
function codexCombatAttackBonus(characterId) {
  return Number(codexEquipmentBonus(characterId).atk || 0);
}

function codexCombatMagicBonus(characterId) {
  return Number(codexEquipmentBonus(characterId).magic || 0);
}

function codexCombatDefenseBonus(characterId) {
  return Number(codexEquipmentBonus(characterId).defense || 0);
}

function codexApplyEquipmentToCharacter(characterId, character) {
  if (!character) return character;
  const bonus = codexEquipmentBonus(characterId);
  return {
    ...character,
    stats: {
      ...(character.stats || {}),
      atk: Number(character.stats?.atk || character.stats?.attack || 0) + bonus.atk,
      magic: Number(character.stats?.magic || character.stats?.mag || 0) + bonus.magic,
      defense: Number(character.stats?.defense || character.stats?.def || character.stats?.ac || 0) + bonus.defense
    }
  };
}


/* ============================================================
   CODEX PHYSICAL EQUIPMENT INTEGRATION — v12.8
   First live combat-stat integration: physical attack bonus.
   Magic and defense remain unchanged until separately tested.
   ============================================================ */
function codexPhysicalAttackDamage(characterId, baseDamage) {
  const bonus = codexCombatAttackBonus(characterId);
  return Math.max(0, Math.floor(Number(baseDamage || 0) + bonus));
}


/* ============================================================
   CODEX LIVE PHYSICAL ATTACK — v12.9
   Uses the tested equipment ATK bonus for a controlled physical hit.
   ============================================================ */
function codexLivePhysicalAttack(characterId, baseDamage, target) {
  const damage = codexPhysicalAttackDamage(characterId, baseDamage);
  if (target && typeof target.hp === 'number') {
    target.hp = Math.max(0, target.hp - damage);
  }
  return damage;
}


/* ============================================================
   CODEX REAL ATTACK BRIDGE — v12.10
   Physical attack action uses the tested equipment ATK bonus.
   ============================================================ */
function codexPhysicalAttackForPartyMember(characterId, baseDamage, target) {
  const damage = codexLivePhysicalAttack(characterId, baseDamage, target);
  return damage;
}

function codexResolvePlayerPhysicalAttack(characterId, baseDamage, target) {
  const damage = codexPhysicalAttackForPartyMember(characterId, baseDamage, target);
  return {
    characterId,
    damage,
    targetHp: target && typeof target.hp === 'number' ? target.hp : null
  };
}


/* v12.13.1 — incoming DEF test */
function codexTestIncomingDamage(characterId, rawDamage) {
  const defense = codexCombatDefenseBonus(characterId);
  const finalDamage = Math.max(1, Number(rawDamage || 0) - defense);
  return {characterId, rawDamage:Number(rawDamage||0), defense, finalDamage};
}
function runJoelDefenseTest() {
  const r=codexTestIncomingDamage('joel', 10);
  const el=document.getElementById('joelDefenseTestResult');
  if(el) el.innerHTML='<strong>Joel</strong> — raw 10 · DEF bonus -'+r.defense+
    ' · final damage <strong>'+r.finalDamage+'</strong>';
}

