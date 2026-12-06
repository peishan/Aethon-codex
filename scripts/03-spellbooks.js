/* MEZSTORM_SPELLBOOK_V1 */
const MEZSTORM_SPELLBOOK_V1 = {
  1: [{id:'lightning_bolt',name:'Lightning Bolt',emoji:'⚡',mp:5,power:1.10,type:'single',description:'Reliable single-target storm magic.'}],
  3: [{id:'thunder_strike',name:'Thunder Strike',emoji:'🌩️',mp:10,power:1.40,type:'single',description:'A heavier bolt backed by thunder.'}],
  5: [{id:'chain_lightning',name:'Chain Lightning',emoji:'⛓️',mp:18,power:1.25,type:'multi',description:'Lightning that can arc between enemies.'}],
  7: [{id:'storm_surge',name:'Storm Surge',emoji:'🌪️',mp:22,power:1.60,type:'multi',description:'A violent burst of storm energy.'}],
  10:[{id:'tempest',name:'Tempest',emoji:'🌩️',mp:35,power:2.20,type:'multi',description:'Mezstorm calls down a devastating storm.'}]
};
function getMezstormKnownSpells(level){
  const known=[];
  Object.keys(MEZSTORM_SPELLBOOK_V1).map(Number).sort((a,b)=>a-b).forEach(l=>{
    if(level>=l) known.push(...MEZSTORM_SPELLBOOK_V1[l]);
  });
  return known;
}
function mezstormSpellById(id){
  return Object.values(MEZSTORM_SPELLBOOK_V1).flat().find(s=>s.id===id)||null;
}
function initializeMezstormSpellbookV1(){
  const mez=(gameState.party||[]).find(p=>p.id==='mezstorm');
  if(!mez) return;
  const known=getMezstormKnownSpells(Number(gameState.level||1));
  mez.spellbook=known.map(s=>s.id);
  if(!Array.isArray(mez.preparedSpells)||!mez.preparedSpells.length){
    mez.preparedSpells=known.slice(0,4).map(s=>s.id);
  } else {
    mez.preparedSpells=mez.preparedSpells.filter(id=>known.some(s=>s.id===id));
    known.forEach(s=>{if(mez.preparedSpells.length<4&&!mez.preparedSpells.includes(s.id)) mez.preparedSpells.push(s.id);});
  }
}
function getMezstormPreparedSpellDataV1(){
  const mez=(gameState.party||[]).find(p=>p.id==='mezstorm');
  if(!mez) return [];
  initializeMezstormSpellbookV1();
  return (mez.preparedSpells||[]).map(mezstormSpellById).filter(Boolean);
}
const STORM_STAFF_V1={id:'storm_staff',name:'Storm Staff',emoji:'⚡',description:'A staff charged with contained lightning.',magicPower:3,mp:5,lightningBonus:0.10};

/* SAN_SPELLBOOK_V1 */
const SAN_SPELLBOOK_V1 = {
  1: [
    { id:'arcane_bolt', name:'Arcane Bolt', emoji:'✨', mp:5, power:1.00,
      type:'single', description:'Reliable single-target arcane damage.' }
  ],
  3: [
    { id:'ember_burst', name:'Ember Burst', emoji:'🔥', mp:10, power:1.35,
      type:'single', description:'Stronger single-target magical damage.' }
  ],
  5: [
    { id:'echo_pulse', name:'Echo Pulse', emoji:'🌌', mp:15, power:1.45,
      type:'single', description:'A Codex-touched pulse of Aethon magic.' }
  ],
  7: [
    { id:'arcane_ward', name:'Arcane Ward', emoji:'🛡️', mp:15, power:0,
      type:'defensive', description:'Protective arcane magic.' }
  ],
  9: [
    { id:'astral_surge', name:'Astral Surge', emoji:'💥', mp:25, power:1.90,
      type:'single', description:'Powerful focused arcane damage.' }
  ],
  10: [
    { id:'daybreak', name:'Daybreak', emoji:'🌟', mp:35, power:2.25,
      type:'single', description:'San’s first major milestone spell.' }
  ],
  12: [
    { id:'astral_lance', name:'Astral Lance', emoji:'☄️', mp:40, power:2.55,
      type:'single', description:'A concentrated lance of astral force.' }
  ],
  15: [
    { id:'veil_breaker', name:'Veil Breaker', emoji:'🌀', mp:45, power:2.80,
      type:'single', description:'Strikes through layered magical defenses.' }
  ],
  18: [
    { id:'starfall', name:'Starfall', emoji:'🌠', mp:55, power:3.10,
      type:'single', description:'Calls down a devastating fragment of the stars.' }
  ],
  20: [
    { id:'aethon_apex', name:'Aethon Apex', emoji:'👑', mp:70, power:3.60,
      type:'single', description:'A high-level expression of San’s arcane mastery.' }
  ]
};

function getSanKnownSpells(level) {
  const known = [];
  Object.keys(SAN_SPELLBOOK_V1)
    .map(Number)
    .sort((a,b) => a-b)
    .forEach(unlockLevel => {
      if (level >= unlockLevel) known.push(...SAN_SPELLBOOK_V1[unlockLevel]);
    });
  return known;
}

function getSanSpellUnlocks(level) {
  return SAN_SPELLBOOK_V1[level] || [];
}


