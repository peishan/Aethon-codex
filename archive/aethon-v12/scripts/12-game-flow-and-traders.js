// ============================================================
// CORE FUNCTIONS
// ============================================================

function installImageDiagnostics() {
  document.addEventListener('error', (event) => {
    const img = event.target;
    if (img && img.tagName === 'IMG') {
      img.classList.add('image-load-failed');
      img.title = 'Image could not be loaded: ' + (img.getAttribute('src') || '');
      console.warn('Aethon Codex image failed to load:', img.getAttribute('src'));
    }
  }, true);
}

function beginGame() {
  installImageDiagnostics();
  document.getElementById('landingPage').style.display = 'none';
  document.getElementById('gameContainer').classList.add('active');
  initParticles();
  updateUI();
}

function startBook(bookNum) {
  document.getElementById('book' + bookNum + 'Transition').classList.remove('active');
  gameState.currentBook = bookNum;
  updateUI();
  saveGame();
}

function closeBook4Transition() {
  document.getElementById('book4Transition').classList.remove('active');
  saveGame();
  switchTab('explore');
}


const CODEX_TRADERS = [
  {
    n:'Lewis', title:'Senior Colleague', zone:'Whispering Woods', zoneLv:1,
    icon:'🧳',
    greeting:'Lewis lays out practical equipment for the road. Nothing extravagant — just enough to get started.',
    stock:[
      {n:'Woodsman Blade', type:'equipment', slot:'weapon', family:'any', atk:2, price:45, d:'A dependable starter weapon.'},
      {n:'Traveler Guard', type:'equipment', slot:'armor', family:'light', defense:2, price:50, d:'Simple protective gear for the road.'},
      {n:'Apprentice Focus', type:'equipment', slot:'weapon', family:'san_focus', magic:1, price:55, d:'A modest focus for a beginning sorcerer.'},
      {n:'Traveler Charm', type:'equipment', slot:'accessory', family:'any', hp:3, price:40, d:'A small charm carried by travelers.'},
      {n:'Knight\'s Lance', type:'equipment', slot:'weapon', family:'knight_lance', atk:3, price:60, d:"Ser Aldric's weapon family. Basic but reliable."},
      {n:'Devout\'s Censer', type:'equipment', slot:'weapon', family:'wren_censer', magic:3, price:60, d:"Sister Wren's weapon family. A censer swung with conviction."},
      {n:'HP Potion', type:'potion', potionId:'hpPotion', price:15, d:'Restores ' + CODEX_POTION_DEFS.hpPotion.restoreHP + ' HP in battle.'},
      {n:'MP Potion', type:'potion', potionId:'mpPotion', price:20, d:'Restores ' + CODEX_POTION_DEFS.mpPotion.restoreMP + ' MP in battle.'},
      {n:'Potion Refill Bundle', type:'potionBundle', hpPotion:3, mpPotion:5, price:130, d:'Tops up 3 HP Potions and 5 MP Potions in one go.'}
    ]
  },
  {
    n:'Ribald', title:'Arms & Adventuring Merchant', zone:'Merchant Quarter', zoneLv:10,
    icon:'🧳',
    greeting:'Ribald opens a much better-stocked case. Some of these pieces clearly came from adventurers who knew what they were doing.',
    stock:[
      {n:'Robe of Vecna', type:'equipment', slot:'armor', family:'san_focus', magic:8, mp:10, price:1800, d:'BG2-inspired legendary mage robe.'},
      {n:'Staff of the Magi', type:'equipment', slot:'weapon', family:'san_focus', magic:7, atk:2, price:2200, d:'BG2-inspired arcane staff.'},
      {n:'Ring of the Ram', type:'equipment', slot:'accessory', family:'any', magic:4, price:900, d:'BG2-inspired magical ring.'},
      {n:'Girdle of Hill Giant Strength', type:'equipment', slot:'accessory', family:'any', atk:5, price:1100, d:'BG2-inspired strength-enhancing belt.'},
      {n:'Flail of Ages', type:'equipment', slot:'weapon', family:'any', atk:8, price:2400, d:'BG2-inspired enchanted flail.'},
      {n:'Lance of the Unbroken', type:'equipment', slot:'weapon', family:'knight_lance', atk:7, defense:2, price:2000, d:"A finer weapon for Ser Aldric's chosen family."},
      {n:'Censer of Quiet Conviction', type:'equipment', slot:'weapon', family:'wren_censer', magic:7, hp:5, price:2000, d:"A finer weapon for Sister Wren's chosen family."}
    ]
  },
  {
    // Gated by level for now (roughly Book V's expected range) as a
    // placeholder — swap zoneLv-gating for an actual Book V chapter/Temple-
    // discovery flag once those chapters exist.
    n:'Temple Custodian', title:'Keeper of the Restored Temple', zone:'The Temple', zoneLv:20,
    icon:'🕯️',
    greeting:'The Custodian tends what the Cult left in ruins. "Take what you need. No one should have to carry a locked page alone."',
    stock:[
      {n:'Purifying Incense', type:'material', materialId:'purifyingIncense', price:35, d:'Burned at the Temple to cure a Closed Eye affliction.'}
    ]
  }
];
const CODEX_TRADER_BY_NAME = Object.fromEntries(CODEX_TRADERS.map(t=>[t.n,t]));

function renderCodexTraderPanel(){
  const panel=document.getElementById('codexTraderPanel'), list=document.getElementById('codexTraderList');
  const gold=document.getElementById('codexTraderGold');
  if(!panel||!list)return;
  panel.style.display='block';
  if(gold)gold.textContent=Number(gameState.gold||0);
  list.innerHTML=CODEX_TRADERS.map((trader,ti)=>{
    const unlocked=trader.n==='Lewis'||Number(gameState.level||0)>=Number(trader.zoneLv||1);
    let s='<div class="trader-card '+(unlocked?'':'locked')+'"><div class="trader-name">'+trader.icon+' '+trader.n+'</div>';
    s+='<div class="trader-zone">'+trader.title+' · '+trader.zone+'</div>';
    if(!unlocked)s+='<div class="trader-item-meta">🔒 Unlocks at level '+trader.zoneLv+'</div>';
    else{
      s+='<div class="trader-greeting">'+trader.greeting+'</div><div class="trader-stock">';
      trader.stock.forEach((item,ii)=>{
        const basePrice=Number(item.price||0);
        const price=getTraderPriceWithHaggling(basePrice);
        const can=Number(gameState.gold||0)>=price;
        const priceLabel=price<basePrice
          ? '<span style="text-decoration:line-through;opacity:.55">'+basePrice+'G</span> '+price+'G'
          : price+'G';
        s+='<div class="trader-item"><div><div class="trader-item-name">✦ '+item.n+'</div><div class="trader-item-meta">'+item.d+'</div></div>';
        s+='<button class="trader-buy" '+(can?'':'disabled')+' onclick="buyFromCodexTrader(\''+trader.n+'\','+ii+')">'+priceLabel+'</button></div>';
      });
      s+='</div>';
    }
    return s+'</div>';
  }).join('');
}
function openCodexTrader(){
  document.querySelectorAll('.dashboard-container,.journal-container,.party-container,.equipment-container,.inventory-container,.loot-container,.battle-container').forEach(c=>c.classList.remove('active'));
  const panel=document.getElementById('codexTraderPanel');
  if(panel)panel.classList.add('active');
  renderCodexTraderPanel();
}
function buyFromCodexTrader(traderName,itemIndex){
  const trader=CODEX_TRADER_BY_NAME[traderName], item=trader&&trader.stock[itemIndex];
  if(!item)return;
  const basePrice=Number(item.price||0);
  const price=getTraderPriceWithHaggling(basePrice);
  if(Number(gameState.gold||0)<price){showNotification('Not enough gold.');return;}

  if (item.type === 'potion') {
    const potions = getPotions();
    potions[item.potionId] = Number(potions[item.potionId] || 0) + 1;
    gameState.gold -= price;
    saveGame(); renderCodexTraderPanel();
    showNotification('Bought ' + item.n + ' for ' + price + 'G.');
    if (typeof renderTrader === 'function') renderTrader();
    return;
  }

  if (item.type === 'potionBundle') {
    const potions = getPotions();
    potions.hpPotion = Number(potions.hpPotion || 0) + Number(item.hpPotion || 0);
    potions.mpPotion = Number(potions.mpPotion || 0) + Number(item.mpPotion || 0);
    gameState.gold -= price;
    saveGame(); renderCodexTraderPanel();
    showNotification('Bought ' + item.n + ' for ' + price + 'G.');
    if (typeof renderTrader === 'function') renderTrader();
    return;
  }

  if (item.type === 'material') {
    const materials = getMaterials();
    materials[item.materialId] = Number(materials[item.materialId] || 0) + 1;
    gameState.gold -= price;
    saveGame(); renderCodexTraderPanel();
    showNotification('Bought ' + item.n + ' for ' + price + 'G.');
    if (typeof renderTrader === 'function') renderTrader();
    return;
  }

  const copy={
    ...item,
    name:item.n,
    type:'equipment',
    slot:item.slot || (item.t==='weapon' ? 'weapon' : item.t==='armor' ? 'armor' : item.t),
    atk:Number(item.atk||0),
    mag:Number(item.mag||item.magic||0),
    def:Number(item.def||item.defense||0),
    defense:Number(item.defense||item.def||0),
    acquiredFrom:'trader',
    sourceTrader:traderName
  };
  delete copy.n; delete copy.price;
  codexEnsureEquipmentInventory().push(copy);
  gameState.gold-=price;
  saveGame(); renderCodexTraderPanel(); renderCodexInventory();
  showNotification('Bought '+item.n+' for '+price+'G.');
  if (typeof renderTrader === 'function') renderTrader();
}


function renderTrader() {
  const list=document.getElementById('traderList');
  const gold=document.getElementById('traderGold');
  if(!list)return;
  if(gold)gold.textContent=Number(gameState.gold||0);
  const traders=Array.isArray(CODEX_TRADERS)?CODEX_TRADERS:[];
  let html=traders.map((trader)=>{
    const unlocked=trader.n==='Lewis'||Number(gameState.level||0)>=Number(trader.zoneLv||1);
    let s='<div class="trader-card '+(unlocked?'':'locked')+'">';
    s+='<div class="trader-name">'+(trader.icon||'🧳')+' '+trader.n+'</div>';
    s+='<div class="trader-zone">'+trader.title+' · '+trader.zone+'</div>';
    if(!unlocked){
      s+='<div class="trader-item-meta">🔒 Unlocks at level '+trader.zoneLv+'</div>';
    } else {
      s+='<div class="trader-greeting">'+trader.greeting+'</div><div class="trader-stock">';
      (trader.stock||[]).forEach((item,ii)=>{
        const basePrice=Number(item.price||0);
        const price=getTraderPriceWithHaggling(basePrice);
        const can=Number(gameState.gold||0)>=price;
        const priceLabel=price<basePrice
          ? '<span style="text-decoration:line-through;opacity:.55">'+basePrice+'G</span> '+price+'G'
          : price+'G';
        s+='<div class="trader-item"><div><div class="trader-item-name">✦ '+item.n+'</div>';
        s+='<div class="trader-item-meta">'+item.d+'</div></div>';
        s+='<button class="trader-buy" '+(can?'':'disabled')+
          ' onclick="buyFromCodexTrader(\''+trader.n+'\','+ii+')">'+priceLabel+'</button></div>';
      });
      s+='</div>';
    }
    return s+'</div>';
  }).join('');

  // Sell-back: turn unequipped loot/equipment into gold from the same panel.
  const sellItems = codexInventoryItems();
  html += '<div class="trader-card"><div class="trader-name">💰 Sell Your Loot</div>' +
    '<div class="trader-zone">Any trader here will buy back unequipped gear.</div>';
  if (!sellItems.length) {
    html += '<div class="trader-item-meta">Nothing to sell right now.</div>';
  } else {
    html += '<div class="trader-stock">';
    sellItems.forEach((item, i) => {
      const value = codexItemSellValue(item);
      html += '<div class="trader-item"><div><div class="trader-item-name">✦ ' + item.name +
        '</div><div class="trader-item-meta">' + item.slot + ' · ' + (item.acquiredFrom || 'unknown source') + '</div></div>';
      html += '<button class="trader-buy" data-index="' + i +
        '" onclick="codexSellInventoryItem(Number(this.dataset.index)); renderTrader();">Sell for ' + value + 'G</button></div>';
    });
    html += '</div>';
  }
  html += '</div>';

  list.innerHTML = html;
}


/* ============================================================
   POST-BOOK 4 FRONTIER — v12.18
   "The Unmapped Road" is a gameplay extension of the exploration
   path established in Book 4 Chapter 13. The repeatable combat,
   rewards and encounter names below are Codex gameplay design,
   not additional Book 4 story chapters.
   ============================================================ */

