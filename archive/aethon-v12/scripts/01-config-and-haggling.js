// Book V's opening chapter is deliberately gated by LEVEL, not just by
// finishing Book 4 — the Unmapped Road exists specifically to be the gap
// between books, and this ties Book V's start to actually having spent
// time there. Recommended/required level: 30 (pure story XP through
// chapter 70 lands around level 26, so this expects a modest amount of
// Unmapped Road grinding, not a marathon). Declared at the very top of the
// file since CODEX_TRADERS references it at module-load time.
const BOOK5_UNLOCK_LEVEL = 30;

// Shortens/replaces the long build-changelog banner in the page footer,
// regardless of what text is baked into the currently deployed index.html.
(function shortenCodexBuildBanner() {
  function apply() {
    document.querySelectorAll('.codex-build-fixed').forEach(el => {
      el.textContent = 'Aethon Codex · v12.91';
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();

// Removes the leftover "Test Senedra — Final Ability" dev/debug button that
// was left sitting on the landing page footer. Done from game.js (rather
// than editing index.html) so the fix works regardless of which index.html
// build is actually deployed.
(function removeSenedraTestButton() {
  function apply() {
    const btn = document.getElementById('senedra-ability-test-v170');
    if (btn) btn.remove();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();

window.codexStartRoadEncounter = function(encounterId) {  try {
    if (typeof window.startGrindingBattle === 'function') {
      return window.startGrindingBattle('unmappedRoad', encounterId);
    }
    if (typeof startGrindingBattleImpl === 'function') {
      return startGrindingBattleImpl('unmappedRoad', encounterId);
    }
    if (typeof showNotification === 'function') showNotification('Could not start this encounter.');
    return false;
  } catch (err) {
    console.error('Road encounter error:', err);
    if (typeof showNotification === 'function') showNotification('Could not start this encounter.');
    return false;
  }
};

function getAisyahHagglingDiscountPercent() {
  return 10;
}
function isAisyahActiveForHaggling() {
  try {
    const party = (typeof getActiveParty === 'function') ? getActiveParty() : [];
    return party.some(p => /aisyah/i.test(String(p?.id || p?.name || '')));
  } catch (e) {
    return false;
  }
}
function getTraderPriceWithHaggling(basePrice) {
  const base = Math.max(1, Math.floor(Number(basePrice) || 0));
  if (!isAisyahActiveForHaggling()) return base;
  const pct = getAisyahHagglingDiscountPercent();
  return Math.max(1, Math.floor(base * (1 - pct / 100)));
}

// Offline/idle regeneration — HP and MP were previously frozen in time
// whenever the app was closed; this restores a portion of both based on
// how long it's been since the save was written, framed as the party
// resting. A full 8 hours away (a night's rest) fully restores everyone,
// including reviving anyone who'd fallen. Scales linearly below that, and
// does nothing for a quick reopen (under 30 minutes) so it doesn't feel
// like it's constantly firing during normal play.
function codexApplyOfflineRegen(savedAtISOString) {
  const savedAt = Date.parse(savedAtISOString);
  if (!Number.isFinite(savedAt)) return;

  const hoursAway = (Date.now() - savedAt) / (1000 * 60 * 60);
  if (hoursAway < 0.5) return;

  const FULL_REST_HOURS = 8;
  const percent = Math.min(1, hoursAway / FULL_REST_HOURS);

  let anyChange = false;
  let anyRevived = false;

  (gameState.party || []).forEach(p => {
    if (!p.joined) return;
    const maxHP = Number(p.stats?.maxHP || p.stats?.hp || 1);
    const maxMP = Number(p.stats?.maxMP || p.stats?.mp || 0);
    const beforeHP = Number(p.currentHP || 0);
    const beforeMP = Number(p.currentMP || 0);
    const wasFallen = beforeHP <= 0;

    p.currentHP = Math.min(maxHP, beforeHP + Math.round(maxHP * percent));
    p.currentMP = Math.min(maxMP, beforeMP + Math.round(maxMP * percent));

    if (p.currentHP !== beforeHP || p.currentMP !== beforeMP) anyChange = true;
    if (wasFallen && p.currentHP > 0) anyRevived = true;
  });

  if (anyChange && typeof showNotification === 'function') {
    const wholeHours = Math.round(hoursAway);
    const timeLabel = wholeHours >= 1
      ? wholeHours + ' hour' + (wholeHours === 1 ? '' : 's')
      : 'a while';
    let msg = 'While you were away (' + timeLabel + '), the party rested';
    msg += percent >= 1 ? ' and is fully restored.' : '.';
    if (anyRevived) msg += ' Fallen allies are back on their feet.';
    showNotification(msg);
  }

  // Persist immediately — otherwise this only lives in memory until the
  // next unrelated action happens to trigger a save, and a reload before
  // that point would silently recompute the same regen from the old
  // savedAt timestamp instead of building on top of it.
  if (anyChange && typeof saveGame === 'function') saveGame();
}

/* ENTER_CODEX_SAVE_FIX_V150 */
function enterCodexV150() {
  try {
    const raw = localStorage.getItem('aethonCodexSave');
    if (!raw) {
      gameState = createInitialGameState();
      beginGame();
      if (typeof showNotification === 'function') showNotification('New journey started');
      return true;
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      alert('A saved journey exists, but its JSON could not be read. Your save was not changed.');
      console.error('Save JSON parse failed:', e);
      return false;
    }

    if (!data || !data.gameState || typeof data.gameState !== 'object') {
      alert('A saved journey exists, but it uses an unsupported save format. Your save was not changed.');
      console.error('Save structure invalid:', data);
      return false;
    }

    try {
      if (typeof applySaveData !== 'function' || !applySaveData(data)) {
        throw new Error('applySaveData returned false');
      }
    } catch (e) {
      alert('Your saved journey could not be loaded. Your save was not changed.');
      console.error('Save application failed:', e);
      return false;
    }

    codexApplyOfflineRegen(data.savedAt);

    beginGame();
    if (typeof showNotification === 'function') showNotification('Saved journey loaded');
    return true;
  } catch (e) {
    console.error('Enter Codex failed:', e);
    alert('Your saved journey could not be loaded. Your save was not changed.');
    return false;
  }
}

