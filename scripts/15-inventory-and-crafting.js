function renderCodexInventory() {
  const el=document.getElementById('codexInventoryList');
  if(!el)return;
  const items=codexInventoryItems();
  const state=codexEnsureEquipmentState();
  const potions=getPotions();

  const roster=['san','joel','aisyah','mezstorm','eliz','senedra','zaki'];
  const names={san:'San',joel:'Joel',aisyah:'Aisyah',mezstorm:'Mezstorm',eliz:'Eliz',senedra:'Senedra',zaki:'Zaki'};

  let potionCard='<div class="inventory-card"><div class="inventory-section-title">Potions</div>'+
    '<div class="inventory-item-meta">🧪 HP Potion x'+potions.hpPotion+' · 💧 MP Potion x'+potions.mpPotion+'</div></div>';

  let equipped='<div class="inventory-card"><div class="inventory-section-title">Equipped</div>';

  roster.forEach(id=>{
    const e=state[id]||{};
    const member=(gameState.party||[]).find(p=>p.id===id);
    const base=member && member.stats ? member.stats : {};
    const effective=codexBattleCharacterStats(id,member||{});

    equipped+='<div class="character-equipment-row"><div class="character-equipment-name">'+names[id]+'</div>';

    ['weapon','armor','accessory'].forEach(slot=>{
      const x=e[slot];
      equipped+='<div class="slot-row"><span>'+slot+': '+(x?x.name:'—')+'</span>';
      if(x){
        equipped+='<button class="equip-btn" onclick="codexUnequipFromCharacter(\''+id+'\',\''+slot+'\')">Unequip</button>';
      }
      equipped+='</div>';
    });

    equipped+='<div class="stat-compare">'+
      '<span>ATK '+Number(base.atk||base.attack||0)+' → <strong>'+effective.atk+'</strong></span>'+
      '<span>MAG '+Number(base.magic||base.mag||0)+' → <strong>'+effective.magic+'</strong></span>'+
      '<span>DEF '+Number(base.defense||base.def||base.ac||0)+' → <strong>'+effective.defense+'</strong></span>'+
      '</div></div>';
  });

  equipped+='</div>';

  let inventory='<div class="inventory-card"><div class="inventory-section-title">Inventory</div>';
  if(!items.length) {
    inventory+='<div class="inventory-empty">No unequipped equipment.</div>';
  } else {
    inventory+=items.map((item,i)=>{
      const buttons=roster.filter(id=>codexCanEquip(id,item)).map(id=>
        '<button class="equip-btn" data-index="'+i+'" data-character="'+id+
        '" onclick="codexEquipFromInventory(Number(this.dataset.index), this.dataset.character)">Equip to '+names[id]+'</button>'
      ).join(' ');
      const sellValue=codexItemSellValue(item);
      const sellBtn='<button class="equip-btn sell-btn" data-index="'+i+
        '" onclick="codexSellInventoryItem(Number(this.dataset.index))">Sell for '+sellValue+'G</button>';
      return '<div class="inventory-item"><div class="inventory-item-name">'+item.name+
        '</div><div class="inventory-item-meta">'+item.slot+' · '+(item.acquiredFrom||'unknown source')+
        '</div><div class="equip-actions">'+buttons+' '+sellBtn+'</div></div>';
    }).join('');
  }
  inventory+='</div>';

  el.innerHTML=potionCard+renderCodexCrafting()+equipped+inventory;
}

// Simple valuation for loot/equipment items so traders can buy them back —
// no per-item price table exists yet, so this derives a fair gold value
// from the item's combined stat bonuses (higher-stat gear sells for more).
function codexItemSellValue(item) {
  const statTotal = Number(item.atk||0) + Number(item.magic||item.mag||0) +
    Number(item.defense||item.def||0) + Number(item.hp||0);
  return Math.max(15, 20 + statTotal * 12);
}

function codexSellInventoryItem(index) {
  const inventory = codexEnsureEquipmentInventory();
  const item = inventory[Number(index)];
  if (!item) return;
  const value = codexItemSellValue(item);
  inventory.splice(Number(index), 1);
  gameState.gold = Number(gameState.gold || 0) + value;
  saveGame();
  renderCodexInventory();
  showNotification('Sold ' + item.name + ' for ' + value + 'G.');
}

/* ============================================================
   CODEX CRAFTING — "The Codex remembers what is broken down."
   Two salvage recipes turn any spare, unequipped loot into potions
   (thematically: the Codex reclaims discarded gear as raw essence).
   One signature recipe combines specific early-game loot into a rare
   dual-restore Elixir, so hunting for its ingredients feels like a
   small side-quest rather than just busywork.
   ============================================================ */
const CODEX_RECIPES = [
  {
    id: 'salvage_hp',
    name: 'Salvage into HP Potion',
    icon: '🧪',
    desc: 'The Codex breaks down 2 unequipped items into a restorative brew.',
    namedCost: [],
    anyCost: 2,
    yieldPotion: 'hpPotion',
    yieldAmount: 1
  },
  {
    id: 'salvage_mp',
    name: 'Salvage into MP Potion',
    icon: '💧',
    desc: 'The Codex breaks down 2 unequipped items into a mana-rich brew.',
    namedCost: [],
    anyCost: 2,
    yieldPotion: 'mpPotion',
    yieldAmount: 1
  },
  {
    id: 'codex_elixir',
    name: 'Brew a Codex Elixir',
    icon: '✨',
    desc: 'Requires an Arcane Shard, a Traveler Charm, and one more unequipped item. Yields an elixir that restores both HP and MP at once.',
    namedCost: ['Arcane Shard', 'Traveler Charm'],
    anyCost: 1,
    yieldPotion: 'elixir',
    yieldAmount: 1
  }
];

// Checks feasibility without mutating the inventory: removes the named
// ingredients from a scratch copy first, then confirms enough items remain
// for the "any" portion of the cost.
function codexRecipeCanCraft(recipe) {
  const inventory = codexEnsureEquipmentInventory();
  const remaining = inventory.slice();
  for (const name of (recipe.namedCost || [])) {
    const idx = remaining.findIndex(it => it.name === name);
    if (idx < 0) return false;
    remaining.splice(idx, 1);
  }
  return remaining.length >= Number(recipe.anyCost || 0);
}

function codexCraftRecipe(recipeId) {
  const recipe = CODEX_RECIPES.find(r => r.id === recipeId);
  if (!recipe) return;
  if (!codexRecipeCanCraft(recipe)) {
    showNotification('Missing materials for ' + recipe.name + '.');
    return;
  }

  const inventory = codexEnsureEquipmentInventory();
  (recipe.namedCost || []).forEach(name => {
    const idx = inventory.findIndex(it => it.name === name);
    if (idx >= 0) inventory.splice(idx, 1);
  });
  for (let i = 0; i < Number(recipe.anyCost || 0); i++) {
    if (inventory.length) inventory.splice(0, 1);
  }

  const potions = getPotions();
  potions[recipe.yieldPotion] = Number(potions[recipe.yieldPotion] || 0) + Number(recipe.yieldAmount || 1);

  saveGame();
  renderCodexInventory();
  if (typeof renderTrader === 'function') renderTrader();
  showNotification('Crafted ' + recipe.name + '!');
}

function renderCodexCrafting() {
  let html = '<div class="inventory-card"><div class="inventory-section-title">Codex Crafting</div>';
  CODEX_RECIPES.forEach(recipe => {
    const can = codexRecipeCanCraft(recipe);
    html += '<div class="inventory-item"><div class="inventory-item-name">' + recipe.icon + ' ' + recipe.name + '</div>' +
      '<div class="inventory-item-meta">' + recipe.desc + '</div>' +
      '<div class="equip-actions"><button class="equip-btn" ' +
      (can ? '' : 'disabled style="opacity:.4;cursor:not-allowed;"') +
      ' onclick="codexCraftRecipe(\'' + recipe.id + '\')">Craft</button></div></div>';
  });
  html += '</div>';
  return html;
}

function codexEquipFromInventory(index, characterId) {
  if (codexEquipItem(Number(index), characterId)) {
    saveGame();
    renderCodexInventory();
    showNotification('Equipment equipped. Combat stats are now calculated from equipped gear.');
  }
}

function codexUnequipFromCharacter(characterId, slot) {
  if (codexUnequipItem(characterId, slot)) {
    saveGame();
    renderCodexInventory();
    showNotification('Equipment returned to inventory.');
  }
}


function renderLootFoundation(){
  const el=document.getElementById('lootRoster');
  if(!el)return;
  const labels={chest:'Chests',monster:'Monster Drops',boss:'Boss Drops'};
  el.innerHTML=Object.keys(labels).map(type=>{
    const rows=getCodexLoot(type).map(item=>
      '<div class="loot-item">• '+item.name+' — '+item.slot+
      (item.owner?' · '+item.owner:'')+'</div>'
    ).join('');
    return '<div class="loot-card"><div class="loot-type">'+labels[type]+'</div>'+rows+'</div>';
  }).join('');
}

function renderEquipmentFoundation(){
  const el=document.getElementById('equipmentRoster');
  if(!el)return;
  const core=['san','joel','aisyah','mezstorm','eliz','senedra','zaki'];
  el.innerHTML=core.map(id=>{
    const member=(gameState.party||[]).find(p=>p.id===id);
    const name=member?member.name:id;
    const items=CODEX_EQUIPMENT.filter(item=>codexCanEquip(id,item));
    const list=items.map(item=>'<div class="equipment-slots">• '+item.name+' — '+item.slot+'</div>').join('');
    return '<div class="equipment-card"><div class="equipment-name">'+name+'</div>'+list+'</div>';
  }).join('');
}

