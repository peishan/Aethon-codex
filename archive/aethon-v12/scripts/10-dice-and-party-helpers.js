// ============================================================
// UTILITY FUNCTIONS
// ============================================================

function rollDie(sides) { return Math.floor(Math.random() * sides) + 1; }

function rollDice(count, sides) {
  let total = 0;
  for (let i = 0; i < count; i++) total += rollDie(sides);
  return total;
}

function getModifier(stat) { return Math.floor((stat - 50) / 5); }

function showDice(roll, modifier, total, label, callback) {
  const display = document.getElementById('diceDisplay');
  const box = document.getElementById('diceBox');
  const result = document.getElementById('diceResult');
  const detail = document.getElementById('diceDetail');

  display.classList.add('active');
  box.classList.add('rolling');
  box.textContent = '?';
  result.textContent = 'Rolling...';
  detail.textContent = label || '';

  setTimeout(() => {
    box.classList.remove('rolling');
    box.textContent = roll;
    result.textContent = total >= 20 ? 'CRITICAL HIT!' : total >= 15 ? 'Strong Hit!' : total >= 10 ? 'Hit!' : total >= 5 ? 'Glancing Blow' : 'Miss!';
    detail.textContent = (label ? label + ' | ' : '') + 'd20: ' + roll + (modifier !== 0 ? ' + ' + modifier : '') + ' = ' + total;

    setTimeout(() => {
      display.classList.remove('active');
      if (callback) callback();
    }, 1500);
  }, 1000);
}

function addCombatLog(message, type) {
  const battle = gameState.battleState;
  if (!battle) return;

  if (!Array.isArray(battle.log)) battle.log = [];
  battle.log.push({message: String(message), type: type || 'info'});
  if (battle.log.length > 30) battle.log.shift();

  // Keep the existing Battle Arena renderer authoritative.
  renderBattle();
}




function showDamagePopup(element, amount, type) {
  const popup = document.createElement('div');
  popup.className = 'damage-popup ' + (type || 'damage');
  popup.textContent = (type === 'heal' ? '+' : '-') + amount;
  const rect = element.getBoundingClientRect();
  popup.style.left = rect.left + rect.width / 2 + 'px';
  popup.style.top = rect.top + 'px';
  document.body.appendChild(popup);
  setTimeout(() => popup.remove(), 1500);
}

function showXP(amount) {
  const container = document.getElementById('xpNotification');
  const popup = document.createElement('div');
  popup.className = 'xp-popup';
  popup.textContent = '+' + amount + ' XP';
  container.appendChild(popup);
  setTimeout(() => popup.remove(), 2000);
}

// ============================================================
// PARTY FUNCTIONS
// ============================================================

function getActiveParty() {
  return gameState.party.filter(p => p.active && p.currentHP > 0);
}

function getPartyMember(id) {
  return gameState.party.find(p => p.id === id);
}

function healPartyMember(id, amount) {
  const member = getPartyMember(id);
  if (!member) return;
  member.currentHP = Math.min(member.currentHP + amount, member.stats.maxHP);
}

function damagePartyMember(id, amount) {
  const member = getPartyMember(id);
  if (!member) return;

  const incoming = Math.max(0, Number(amount) || 0);
  const remaining = member.currentHP - incoming;

  // Soel's spiritual identity makes him unkillable. Lethal damage causes
  // Spirit Flame reforming rather than a normal death/downed state.
  if (member.id === 'soel' && remaining <= 0) {
    member.currentHP = Math.max(1, Math.floor(Number(member.stats?.maxHP || 1) * 0.35));
    addCombatLog('🔥 SOEL — SPIRIT FLAME! SOEL REFORMS!', 'skill');
    return;
  }

  // Eliz is likewise protected from permanent battle death.
  if (member.id === 'eliz' && remaining <= 0) {
    member.currentHP = Math.max(1, Math.floor(Number(member.stats?.maxHP || 1) * 0.35));
    addCombatLog('✨ ELIZ — SPIRITUAL SURVIVAL!', 'skill');
    return;
  }

  member.currentHP = Math.max(remaining, 0);
}

function restoreMP(id, amount) {
  const member = getPartyMember(id);
  if (!member) return;
  member.currentMP = Math.min(member.currentMP + amount, member.stats.maxMP);
}

function spendMP(id, amount) {
  const member = getPartyMember(id);
  if (!member) return false;
  if (member.currentMP < amount) return false;
  member.currentMP -= amount;
  return true;
}

