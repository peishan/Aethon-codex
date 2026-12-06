function createInitialGameState() {
  return {
    currentBook: 1,
    selectedBook: 1,
    xp: 0,
    level: 1,
    gold: 0,
    potions: { hpPotion: 3, mpPotion: 5, elixir: 0 },
    materials: { purifyingIncense: 0 },
    afflictions: [],
    inventory: [],
    memories: [],
    completedChapters: [],
    activeQuests: [],
    completedQuests: [],
    unlockedChapters: [1],
    currentTab: 'dashboard',
    journalChapter: null,
    battleState: null,
    battleInputLocked: false,
    bondPoints: 0,
    readJournal: [],
    party: GAME_DATA.partyMembers.map(p => ({ ...p, currentHP: p.stats.hp, currentMP: p.stats.mp, buffs: [], debuffs: [] }))
  };
}

let gameState = createInitialGameState();

// ============================================================
// SAVE / LOAD SYSTEM
// ============================================================

const SAVE_KEY = 'aethonCodexSave';
const SAVE_VERSION = 11;

function getSavePayload() {
  return {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    gameState: gameState
  };
}

function saveGame() { return saveGameV148(); }

function applySaveData(data) {
  if (!data || !data.gameState) return false;

  const loaded = data.gameState;
  const previousVersion = Number(data.version || 0);

  // Start from the current schema so newly introduced fields always exist.
  const baseState = {
    currentBook: 1,
    selectedBook: 1,
    xp: 0,
    level: 1,
    gold: 0,
    potions: { hpPotion: 3, mpPotion: 5, elixir: 0 },
    materials: { purifyingIncense: 0 },
    afflictions: [],
    inventory: [],
    memories: [],
    completedChapters: [],
    activeQuests: [],
    completedQuests: [],
    unlockedChapters: [1],
    currentTab: 'dashboard',
    journalChapter: null,
    battleState: null,
    battleInputLocked: false,
    bondPoints: 0,
    readJournal: [],
    party: GAME_DATA.partyMembers.map(p => ({
      ...p,
      currentHP: p.stats.hp,
      currentMP: p.stats.mp,
      buffs: [],
      debuffs: []
    }))
  };

  gameState = Object.assign(baseState, loaded);

  // Normalize arrays that older saves may have omitted.
  const arrayFields = [
    'inventory', 'memories', 'completedChapters',
    'activeQuests', 'completedQuests', 'unlockedChapters', 'readJournal', 'afflictions'
  ];
  arrayFields.forEach(key => {
    if (!Array.isArray(gameState[key])) gameState[key] = [];
  });

  // A save with a malformed (non-object) potions/materials field shouldn't
  // linger — getPotions()/getMaterials() also self-heal, but fixing it
  // here keeps gameState consistent immediately after load.
  if (!gameState.potions || typeof gameState.potions !== 'object') {
    gameState.potions = { hpPotion: 3, mpPotion: 5, elixir: 0 };
  }
  if (!gameState.materials || typeof gameState.materials !== 'object') {
    gameState.materials = { purifyingIncense: 0 };
  }

  // Older saves can contain a stale/partial battle object. Never resume an
  // unknown battle state during this migration; story progression is safer.
  gameState.battleState = null;
  gameState.battleInputLocked = false;

  // Rebuild the party from the current canonical roster, preserving only
  // compatible persistent fields from the saved roster.
  const savedParty = Array.isArray(loaded.party) ? loaded.party : [];
  gameState.party = GAME_DATA.partyMembers.map(p => {
    const saved = savedParty.find(m => m.id === p.id);
    const member = {
      ...p,
      currentHP: p.stats.hp,
      currentMP: p.stats.mp,
      buffs: [],
      debuffs: []
    };

    if (saved) {
      member.joined = saved.joined !== undefined ? !!saved.joined : !!p.joined;
      member.active = saved.active !== undefined ? !!saved.active : !!p.active;
      member.currentHP = Number.isFinite(Number(saved.currentHP))
        ? Number(saved.currentHP) : p.stats.hp;
      member.currentMP = Number.isFinite(Number(saved.currentMP))
        ? Number(saved.currentMP) : p.stats.mp;
      member.buffs = Array.isArray(saved.buffs) ? saved.buffs : [];
      member.debuffs = Array.isArray(saved.debuffs) ? saved.debuffs : [];
    }

    // Prevent old combat state from making a required story character
    // appear dead or unusable after migration.
    member.currentHP = Math.max(0, Math.min(member.currentHP, member.stats.hp));
    member.currentMP = Math.max(0, Math.min(member.currentMP, member.stats.mp));
    return member;
  });

  // Until a later recruit has actually joined, the original/core party is
  // always active. This prevents legacy saves or early UI interactions from
  // benching the starting roster.
  const laterRecruitJoined = gameState.party.some(
    p => p.joined && !INITIAL_PARTY_IDS.has(p.id)
  );
  if (!laterRecruitJoined) {
    gameState.party.forEach(p => {
      if (INITIAL_PARTY_IDS.has(p.id) && p.joined) p.active = true;
    });
  }

  // Codex fixed-party rule: the seven core members are always JOINED — they
  // can never be un-recruited. Whether they're currently ACTIVE (in the
  // field) or benched at the Stronghold is a separate question, handled by
  // the laterRecruitJoined check above. This used to also force `active`
  // back to true unconditionally here, which silently undid any bench
  // choice on every single save/load — that was the actual reason a
  // bench/swap mechanic could never stick. Soel is still exempt entirely.
  gameState.party.forEach(p => {
    if (CORE_PARTY_IDS.has(p.id) && p.joined !== false) {
      p.joined = true;
    }
    if (FAMILIAR_IDS.has(p.id)) {
      p.joined = true;
      p.active = true;
    }
  });

  // San is the protagonist and must always be recruitable/available.
  const san = gameState.party.find(p => p.id === 'san');
  if (san) {
    san.joined = true;
    san.active = true;
    if (san.currentHP <= 0) san.currentHP = san.stats.hp;
    if (san.currentMP < 0) san.currentMP = san.stats.mp;
  }

  // Clamp progression fields from legacy saves.
  gameState.xp = Math.max(0, Number(gameState.xp) || 0);
  gameState.gold = Math.max(0, Number(gameState.gold) || 0);
  gameState.level = Math.max(1, Number(gameState.level) || 1);
  gameState.currentBook = [1, 2, 3, 4, 5].includes(Number(gameState.currentBook))
    ? Number(gameState.currentBook) : 1;
  gameState.selectedBook = [1, 2, 3, 4, 5].includes(Number(gameState.selectedBook))
    ? Number(gameState.selectedBook) : gameState.currentBook;

  // Legacy saves may have chapter IDs as strings.
  ['completedChapters', 'activeQuests', 'completedQuests', 'unlockedChapters', 'readJournal']
    .forEach(key => {
      gameState[key] = gameState[key]
        .map(Number)
        .filter(Number.isFinite);
    });

  // Migration is applied in memory here. The explicit save routine can be
  // invoked by the user after a successful load; do not save during loading.
  return true;
}

function hasSavedGame() {
  try {
    return !!localStorage.getItem(SAVE_KEY);
  } catch (e) {
    return false;
  }
}

function loadGameFromStorage() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    return applySaveData(JSON.parse(raw));
  } catch (e) {
    console.warn('Could not read saved game:', e);
    return false;
  }
}

function continueSavedGame() { return continueSavedGameV148(); }

function startNewGame() { return startNewGameV148(); }

function exportSave() {
  const payload = getSavePayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const stamp = new Date().toISOString().slice(0, 10);
  a.download = 'aethon-codex-save-' + stamp + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showNotification('Save downloaded');
}

function importSave(event) { return importSaveV148(event); }

