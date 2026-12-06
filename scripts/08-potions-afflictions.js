// ============================================================
// GAME STATE
// ============================================================

const CODEX_POTION_DEFS = {
  hpPotion: { name: 'HP Potion', icon: '🧪', restoreHP: 50 },
  mpPotion: { name: 'MP Potion', icon: '💧', restoreMP: 40 },
  elixir: { name: 'Codex Elixir', icon: '✨', restoreHP: 100, restoreMP: 80 }
};

function getPotions() {
  if (!gameState.potions || typeof gameState.potions !== 'object') {
    gameState.potions = { hpPotion: 3, mpPotion: 5, elixir: 0 };
  }
  if (!Number.isFinite(Number(gameState.potions.hpPotion))) gameState.potions.hpPotion = 0;
  if (!Number.isFinite(Number(gameState.potions.mpPotion))) gameState.potions.mpPotion = 0;
  if (!Number.isFinite(Number(gameState.potions.elixir))) gameState.potions.elixir = 0;
  return gameState.potions;
}

/* ============================================================
   CODEX AFFLICTIONS — "The Closed Eye"
   Deliberately NOT a generic poison/curse status system. The Cult of
   the Closed Eye doesn't damage the body — it dulls conviction. Rather
   than a HP-ticking DoT, an affliction reads in-fiction as the
   afflicted member's own Codex entry going partially LOCKED (reusing
   the game's existing "MEMORY FRAGMENT DETECTED — Status: LOCKED"
   device from the Book V pages), and mechanically softens their MAG
   and DEF by a percentage rather than draining a resource over time.
   Cured with Purifying Incense at the Temple, or in-battle only by
   Sister Wren's Quiet Conviction (she was in the Cult; she recognizes
   it faster than anyone else can).
   ============================================================ */
const CODEX_AFFLICTION_DEFS = {
  closedEye: {
    name: 'Closed Eye',
    icon: '👁️‍🗨️',
    desc: "The Cult's doctrine doesn't wound — it dulls. This member's Codex entry reads as partially LOCKED until purified.",
    magPenaltyPct: 15,
    defPenaltyPct: 10
  }
};

function getAfflictions() {
  if (!Array.isArray(gameState.afflictions)) gameState.afflictions = [];
  return gameState.afflictions;
}

function getMemberAfflictions(characterId) {
  return getAfflictions().filter(a => a.memberId === characterId);
}

function isAfflicted(characterId) {
  return getMemberAfflictions(characterId).length > 0;
}

// Ready-to-call hook for future Book V chapter/battle code — nothing in
// the game triggers this yet, since the Cult of the Closed Eye chapters
// aren't wired into GAME_DATA.chapters yet.
function codexInflictAffliction(characterId, afflictionId) {
  if (!CODEX_AFFLICTION_DEFS[afflictionId]) return false;
  const list = getAfflictions();
  if (list.some(a => a.memberId === characterId && a.afflictionId === afflictionId)) return false; // no stacking
  list.push({ memberId: characterId, afflictionId, appliedAt: Date.now() });
  saveGame();
  return true;
}

function codexCureAffliction(characterId, afflictionId, useIncense) {
  const list = getAfflictions();
  const idx = list.findIndex(a => a.memberId === characterId && a.afflictionId === afflictionId);
  if (idx < 0) return false;

  if (useIncense) {
    const materials = getMaterials();
    if (Number(materials.purifyingIncense || 0) < 1) {
      if (typeof showNotification === 'function') showNotification('Not enough Purifying Incense.');
      return false;
    }
    materials.purifyingIncense -= 1;
  }

  list.splice(idx, 1);
  saveGame();
  return true;
}

function getMaterials() {
  if (!gameState.materials || typeof gameState.materials !== 'object') {
    gameState.materials = { purifyingIncense: 0 };
  }
  if (!Number.isFinite(Number(gameState.materials.purifyingIncense))) gameState.materials.purifyingIncense = 0;
  return gameState.materials;
}

// Applies affliction penalties on top of equipment bonuses. Called from
// codexEffectiveStats() so every stat consumer (battle, previews, spell
// damage) automatically respects afflictions without needing its own check.
function codexAfflictionModifiers(characterId) {
  const afflictions = getMemberAfflictions(characterId);
  let magMultiplier = 1, defMultiplier = 1;
  afflictions.forEach(a => {
    const def = CODEX_AFFLICTION_DEFS[a.afflictionId];
    if (!def) return;
    magMultiplier *= (1 - Number(def.magPenaltyPct || 0) / 100);
    defMultiplier *= (1 - Number(def.defPenaltyPct || 0) / 100);
  });
  return { magMultiplier, defMultiplier };
}

