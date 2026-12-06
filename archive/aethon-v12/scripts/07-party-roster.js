// Party structure — Codex fixed roster
// The seven original companions are always part of the party.
// Soel is a familiar and does not consume a party slot.
// Sister Wren and Ser Aldric are later temporary quest allies.
const CORE_PARTY_IDS = new Set([
  'san', 'joel', 'aisyah', 'mezstorm', 'eliz', 'senedra', 'zaki'
]);
const FAMILIAR_IDS = new Set(['soel']);
// Book V quest allies: recruited later, playable in battle, but not part of
// the fixed core-7 formation and never force-activated on load like the
// core 7 or Soel are.
const QUEST_ALLY_IDS = new Set(['aldric', 'wren']);
// Core starting party used when migrating/loading legacy saves.
const INITIAL_PARTY_IDS = new Set(['san', 'joel', 'aisyah', 'mezstorm', 'eliz', 'senedra', 'zaki']);

function isCorePartyMember(member) {
  return !!member && CORE_PARTY_IDS.has(member.id);
}

function isFamiliar(member) {
  return !!member && FAMILIAR_IDS.has(member.id);
}

function isQuestAlly(member) {
  return !!member && QUEST_ALLY_IDS.has(member.id);
}

function isFixedPartyMember(member) {
  return isCorePartyMember(member) || isFamiliar(member);
}

/* ============================================================
   PARTY BENCH / STRONGHOLD SYSTEM
   The active field roster is capped at 7 (matching the founding core
   seven). San and Soel are exempt from benching entirely — everyone
   else, once JOINED, can be freely swapped between "active" (in the
   field) and benched at the Stronghold. This is what makes a quest ally
   like Aldric joining actually mean something: since the core seven
   already fill the cap, bringing him into the field requires benching
   someone first, exactly the "leaving one party member at the
   stronghold" trade-off this was built for.
   ============================================================ */
const MAX_ACTIVE_PARTY_SIZE = 7;

// San, Joel, and Aisyah are permanently fixed in the active roster (along
// with Soel, who is exempt from benching entirely as a familiar rather
// than a party slot). That leaves Mezstorm, Eliz, Senedra, and Zaki as the
// swappable pool competing with quest allies (Aldric, Wren, future
// recruits) for the remaining active slots.
const UNBENCHABLE_CORE_IDS = new Set(['san', 'joel', 'aisyah']);

function codexActiveRosterCount() {
  return (gameState.party || []).filter(p =>
    p.active && p.joined && !FAMILIAR_IDS.has(p.id)
  ).length;
}

function codexCanBenchMember(characterId) {
  const member = (gameState.party || []).find(p => p.id === characterId);
  if (!member || !member.joined || !member.active) return false;
  if (UNBENCHABLE_CORE_IDS.has(characterId)) return false;
  if (FAMILIAR_IDS.has(characterId)) return false; // Soel is exempt
  return true;
}

function codexBenchMember(characterId) {
  if (!codexCanBenchMember(characterId)) return false;
  const member = gameState.party.find(p => p.id === characterId);
  member.active = false;
  saveGame();
  if (typeof showNotification === 'function') {
    showNotification(member.name + ' returns to the Stronghold.');
  }
  if (typeof renderParty === 'function') renderParty();
  return true;
}

function codexActivateMember(characterId) {
  const member = (gameState.party || []).find(p => p.id === characterId);
  if (!member || !member.joined || member.active) return false;
  if (codexActiveRosterCount() >= MAX_ACTIVE_PARTY_SIZE) {
    if (typeof showNotification === 'function') {
      showNotification('The active roster is full (' + MAX_ACTIVE_PARTY_SIZE + '). Bench someone at the Stronghold first.');
    }
    return false;
  }
  member.active = true;
  saveGame();
  if (typeof showNotification === 'function') {
    showNotification(member.name + ' joins the active party.');
  }
  if (typeof renderParty === 'function') renderParty();
  return true;
}

// Flips a quest ally's joined flag once their actual recruitment chapter
// fires. Respects the active-roster cap: if the field is already full
// (which it will be, since the core seven fill it exactly), the new
// recruit joins but waits at the Stronghold until the player benches
// someone to make room for them.
function codexRecruitQuestAlly(characterId) {
  if (!QUEST_ALLY_IDS.has(characterId)) return false;
  const member = (gameState.party || []).find(p => p.id === characterId);
  if (!member) return false;
  member.joined = true;

  if (codexActiveRosterCount() < MAX_ACTIVE_PARTY_SIZE) {
    member.active = true;
    if (typeof showNotification === 'function') {
      showNotification(member.name + ' has joined the party.');
    }
  } else {
    member.active = false;
    if (typeof showNotification === 'function') {
      showNotification(member.name + ' has joined, but the active roster is full. Visit the Stronghold to bring them into the field.');
    }
  }

  saveGame();
  return true;
}

