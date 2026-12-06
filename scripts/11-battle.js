// ============================================================
// BATTLE SYSTEM
// ============================================================

function chapterHasInteractiveBattle(chapter) {
  return !!(
    chapter &&
    (
      chapter.battle ||
      (chapter.quest && chapter.quest.hasBattle === true)
    )
  );
}

function getChapterBattleConfig(chapter) {
  if (!chapter) return null;
  if (chapter.battle) return chapter.battle;

  // Legacy-compatible adapter: older data may only flag a battle on the quest.
  // We deliberately do not invent boss statistics when the source data does
  // not provide them. Such chapters are reported as needing battle data.
  if (chapter.quest && chapter.quest.hasBattle === true) {
    return {
      missingDefinition: true,
      bossName: chapter.quest.bossName || "Unspecified Encounter",
      bossIcon: chapter.quest.bossIcon || "⚔️"
    };
  }

  return null;
}

function startBattleFromQuest(chapterId) {
  try {
    const id = Number(chapterId);
    const chapter = GAME_DATA.chapters.find(c => c.id === id);
    const battle = getChapterBattleConfig(chapter);

    if (!chapter) {
      showNotification("Battle chapter could not be found.");
      return;
    }

    if (!battle) {
      showNotification("This quest has no interactive battle configured yet.");
      return;
    }

    if (battle.missingDefinition) {
      console.warn("Aethon Codex: chapter is marked for battle but has no battle definition:", id);
      showNotification("Battle data for this encounter still needs to be migrated.");
      return;
    }

    closeQuestModal();
    initBattle(id);
  } catch (error) {
    console.error("Aethon Codex battle start failed:", error);
    gameState.battleState = null;
    gameState.battleInputLocked = false;
    saveGame();
    showNotification("Battle could not start. Your progress is safe.");
  }
}

function initBattle(chapterId) {
  const id = Number(chapterId);
  const chapter = GAME_DATA.chapters.find(c => c.id === id);

  const battleConfig = getChapterBattleConfig(chapter);
  if (!chapter || !battleConfig || battleConfig.missingDefinition) {
    showNotification("Battle data for this encounter still needs to be migrated.");
    return false;
  }

  if (!Array.isArray(gameState.readJournal)) gameState.readJournal = [];
  if (!gameState.readJournal.includes(id)) {
    showNotification("Read this chapter's journal entry first.");
    goReadJournal(id);
    return false;
  }

  // Normalize party state one final time before combat. This is especially
  // important when loading a save created before the party system existed.
  if (!Array.isArray(gameState.party)) {
    gameState.party = [];
  }

  const san = gameState.party.find(p => p.id === 'san');
  if (!san) {
    showNotification("San could not be loaded into the party.");
    return false;
  }

  san.joined = true;
  san.active = true;
  if (!Number.isFinite(Number(san.currentHP)) || san.currentHP <= 0) san.currentHP = san.stats.hp;
  if (!Number.isFinite(Number(san.currentMP)) || san.currentMP < 0) san.currentMP = san.stats.mp;

  // A new battle begins with every currently active living member restored.
  gameState.party.forEach(p => {
    if (p.active && p.joined) {
      p.currentHP = p.stats.hp;
      p.currentMP = p.stats.mp;
      p.buffs = [];
      p.debuffs = [];
    }
  });

  const activeParty = gameState.party.filter(p => p.active && p.joined && p.currentHP > 0);
  if (!activeParty.length) {
    san.active = true;
    san.currentHP = san.stats.hp;
    san.currentMP = san.stats.mp;
    activeParty.push(san);
  }

  gameState.battleInputLocked = false;
  gameState.battleState = {
    chapterId: id,
    boss: {
      name: battleConfig.bossName,
      icon: battleConfig.bossIcon,
      hp: Number(battleConfig.bossHP),
      maxHP: Number(battleConfig.bossMaxHP),
      ac: Number(battleConfig.bossAC),
      phaseIndex: 0,
      phases: Array.isArray(battleConfig.phases) ? battleConfig.phases : []
    },
    turnIndex: -1,
    turnOrder: [],
    round: 1,
    log: [],
    active: true,
    waitingForPlayer: false,
    narrative: 'The battle begins...',
    winner: null
  };

  gameState.battleState.turnOrder = activeParty
    .map(p => ({
      id: p.id,
      initiative: rollDie(20) + getModifier(Number(p.stats.spd) || 10)
    }))
    .sort((a, b) => b.initiative - a.initiative);

  if (!gameState.battleState.turnOrder.length) {
    gameState.battleState.active = false;
    gameState.battleState.winner = 'boss';
    showNotification("No active party members are available.");
    return false;
  }

  addCombatLog("=== Battle begins! ===", "phase");
  switchTab('battle');

  // Begin the actual turn cycle. The previous build rendered the battle
  // while turnIndex was 0 but never handed control to the first actor, so
  // when Joel/Aisyah/etc. rolled first there were no San action buttons.
  nextTurn();

  // On mobile, move the viewport to the newly opened battle panel.
  requestAnimationFrame(() => {
    const battlePanel = document.getElementById('battleTab');
    if (battlePanel) {
      battlePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  return true;
}

function getCurrentPhase(boss) {
  const hpPercent = (boss.hp / boss.maxHP) * 100;
  for (let i = boss.phases.length - 1; i >= 0; i--) {
    if (hpPercent <= boss.phases[i].threshold) {
      return i;
    }
  }
  return 0;
}

function updateBossPhase() {
  const battle = gameState.battleState;
  const newPhase = getCurrentPhase(battle.boss);
  if (newPhase !== battle.boss.phaseIndex) {
    battle.boss.phaseIndex = newPhase;
    const phase = battle.boss.phases[newPhase];
    battle.boss.ac = phase.ac;
    addCombatLog('=== ' + battle.boss.name + ' enters ' + phase.name + ' Phase! ===', 'phase');
    addCombatLog(phase.desc, 'info');
  }
}


function chooseCompanionSkill(member, battle) {
  if (!member || member.currentHP <= 0) return 'attack';
  const mp = Number(member.currentMP || 0);
  const hpRatio = Number(member.currentHP || 0) / Number(member.stats?.maxHP || 1);
  const bossRatio = battle?.boss ? Number(battle.boss.hp || 0) / Number(battle.boss.maxHP || 1) : 1;

  if (member.id === 'zaki') {
    if (mp >= 15 && hpRatio < 0.45 && !member._ironWillUsedThisRound) {
      member._ironWillUsedThisRound = true;
      return 'iron_will';
    }
    if (mp >= 15 && !battle._battleCryUsed && bossRatio > 0.45) {
      battle._battleCryUsed = true;
      return 'battle_cry';
    }
    if (mp >= 20 && (bossRatio < 0.55 || Math.random() < 0.22)) return 'vanguard_charge';
  }
  return 'attack';
}


function companionAIAction(member, battle) {
  if (!member || !battle || !battle.active || member.currentHP <= 0) return {type:'skip'};

  const hpRatio = Number(member.currentHP || 0) / Number(member.stats?.maxHP || 1);
  const mp = Number(member.currentMP || 0);
  const active = getActiveParty();

  // Emergency potion fallback — highest priority for every companion, not
  // just Eliz. This exists because the party could otherwise wipe when
  // Eliz is out of MP (or has already used her once-per-battle
  // Resurrection) and no one else has a way to bring a fallen ally back
  // or keep themselves standing. Any companion's turn can spend a shared
  // potion when there's a real emergency; ordinary healing/skills still
  // take priority the rest of the time.
  //
  // IMPORTANT: unlike the magic Resurrection spell (which Eliz genuinely
  // cannot cast on herself), a potion has no such restriction — if Eliz
  // herself is the one who falls, she still needs to be revivable, or the
  // party permanently loses its healer with no fallback. Only Soel is
  // excluded here (his "reforming" is its own separate story mechanic).
  const roster = gameState.party.filter(p => p.active);
  const eliz = roster.find(p => p.id === 'eliz');
  const elizCanResurrect = !!eliz && eliz.currentHP > 0 &&
    Number(eliz.currentMP || 0) >= 30 && !battle._elizResurrectionUsed;
  const fallenAlly = roster.find(p =>
    p.currentHP <= 0 && p.id !== 'soel'
  );
  if (fallenAlly && !elizCanResurrect) {
    const potions = getPotions();
    if (Number(potions.hpPotion || 0) > 0) {
      return {type:'item', item:'hpPotion', targetId: fallenAlly.id};
    }
    if (Number(potions.elixir || 0) > 0) {
      return {type:'item', item:'elixir', targetId: fallenAlly.id};
    }
  }
  // No one can revive right now and this member themselves is critically
  // low — save them with a potion rather than risking they're next to fall.
  if (hpRatio > 0 && hpRatio <= 0.25 && mp < 15) {
    const potions = getPotions();
    if (Number(potions.hpPotion || 0) > 0) {
      return {type:'item', item:'hpPotion', targetId: member.id};
    }
  }

  // Zaki — Fighter.
  if (member.id === 'zaki') {
    const bossRatio = battle.boss ? Number(battle.boss.hp || 0) / Number(battle.boss.maxHP || 1) : 1;
    if (mp >= 20 && bossRatio <= 0.55) return {type:'skill', skill:'vanguard_charge'};
    if (mp >= 15 && !battle._battleCryUsed && bossRatio > 0.45) {
      battle._battleCryUsed = true;
      return {type:'skill', skill:'battle_cry'};
    }
    if (mp >= 15 && hpRatio <= 0.45 && !member._ironWillUsed) {
      member._ironWillUsed = true;
      return {type:'skill', skill:'iron_will'};
    }
  }

  // Joel — Paladin.
  if (member.id === 'joel') {
    const lowest = active
      .filter(p => p.currentHP > 0)
      .sort((a,b) => (a.currentHP/a.stats.maxHP) - (b.currentHP/b.stats.maxHP))[0];

    if (mp >= 20 && lowest && (lowest.currentHP / lowest.stats.maxHP) <= 0.60 && !battle._divineProtectionUsed) {
      battle._divineProtectionUsed = true;
      return {type:'skill', skill:'divine_protection'};
    }
    if (mp >= 20 && hpRatio <= 0.50 && !battle._divineProtectionUsed) {
      battle._divineProtectionUsed = true;
      return {type:'skill', skill:'divine_protection'};
    }
  }

  // Ser Aldric — Knight. Gets stronger the worse the fight is going for
  // him personally, rather than being a shield-bearer like Joel.
  if (member.id === 'aldric') {
    if (hpRatio > 0 && hpRatio <= 0.35 && mp >= 20) {
      return {type:'skill', skill:'Second Wind'};
    }
    if (hpRatio > 0 && hpRatio <= 0.55 && mp >= 15 && Number(member._defBonusTurns || 0) <= 0) {
      return {type:'skill', skill:'Guard the Line'};
    }
    if (mp >= 30) {
      return {type:'skill', skill:'Unbroken Resolve'};
    }
  }

  // Sister Wren — Devout. Priority: cleanse an affliction (her unique tie
  // to the Cult), then emergency party healing, then a preventive ward —
  // rather than duplicating Eliz's single-target Heal/Resurrection kit.
  if (member.id === 'wren') {
    const afflictedAlly = getAfflictions().find(a => {
      const ally = gameState.party.find(p => p.id === a.memberId && p.active && p.currentHP > 0);
      return !!ally;
    });
    if (afflictedAlly && mp >= 15) {
      return {type:'skill', skill:'Quiet Conviction'};
    }
    const lowestLiving = active
      .filter(p => p.currentHP > 0)
      .sort((a,b) => (a.currentHP/a.stats.maxHP) - (b.currentHP/b.stats.maxHP))[0];
    if (lowestLiving && (lowestLiving.currentHP / lowestLiving.stats.maxHP) <= 0.5 && mp >= 35) {
      return {type:'skill', skill:'Last Rites'};
    }
    if (mp >= 20 && Number(member._mitigationTurns || 0) <= 0) {
      return {type:'skill', skill:'Sanctuary Ward'};
    }
  }

  // Eliz — Healer / Resurrection.
  if (member.id === 'eliz') {
    // NOTE: getActiveParty() only returns members with currentHP > 0, so it
    // can never contain a fallen ally. Use the full active-flagged roster
    // here so resurrection can actually be detected and chosen.
    const roster = gameState.party.filter(p => p.active);
    const living = roster.filter(p => p.currentHP > 0);
    const fallen = roster.filter(p =>
      p.currentHP <= 0 &&
      p.id !== 'eliz' &&
      p.id !== 'soel'
    );

    // Resurrection has the highest priority, but only once per battle for now.
    if (mp >= 30 && fallen.length && !battle._elizResurrectionUsed) {
      battle._elizResurrectionUsed = true;
      return {type:'skill', skill:'resurrection'};
    }

    // Heal the most injured living ally before she attacks.
    const lowest = living
      .filter(p => p !== member)
      .sort((a,b) => (a.currentHP/a.stats.maxHP) - (b.currentHP/b.stats.maxHP))[0];

    if (mp >= 15 && lowest && (lowest.currentHP / lowest.stats.maxHP) <= 0.60 && !battle._elizHealUsedThisRound) {
      battle._elizHealUsedThisRound = true;
      return {type:'skill', skill:'heal'};
    }
  }


  // Senedra — Scout. During the dedicated test, exercise her real spellbook
  // instead of falling back to basic attacks.
  if (member.id === 'senedra' && window._senedraAbilityTestV172) {

  }  
  // Aisyah — Coup de Grace test: target is deliberately weakened by the test
  // launcher, then the actual companion AI selects the existing skill executor.
  if (member.id === 'aisyah' && window.__removed_test_flag) {
    const hp = Number(battle.boss?.currentHP ?? battle.boss?.hp ?? 0);
    const maxHp = Number(battle.boss?.maxHP ?? battle.boss?.hp ?? 1);
    if (hp > 0 && hp <= maxHp * 0.25 && !battle._aisyahCoupDeGraceUsed) {
      battle._aisyahCoupDeGraceUsed = true;
      return {type:'skill', skill:'coup_de_grace'};
    }
  }

return {type:'attack'};
}


function executeCompanionSkill(member, skill, battle) {
  if (!member || !battle || !battle.active) return false;
  const boss = battle.boss;
  const spend = (amount) => {
    member.currentMP = Math.max(0, Number(member.currentMP || 0) - amount);
  };

  if (member.id === 'senedra') {
    if (skill === 'reveal_weakness' && member.currentMP >= 10) {
      spend(10);
      boss.ac = Math.max(0, Number(boss.ac || 0) - 3);
      boss._revealWeaknessTurns = 2;
      addCombatLog('👁️ ' + member.name.toUpperCase() + " — REVEAL WEAKNESS!", 'skill');
      addCombatLog(boss.name + ' is exposed! AC -3 for 2 turns.', 'info');
      battle.narrative = member.name + " exposes the enemy's weakness!";
      return true;
    }
    if (skill === 'hunter_mark' && member.currentMP >= 20) {
      spend(20);
      boss._hunterMarkedTurns = 2;
      addCombatLog('🎯 ' + member.name.toUpperCase() + " — HUNTER'S MARK!", 'skill');
      addCombatLog(boss.name + ' is marked! Attacks against it deal +50% damage.', 'info');
      battle.narrative = member.name + " marks the enemy for the party!";
      return true;
    }
    if (skill === 'trailblazer' && member.currentMP >= 15) {
      spend(15);
      gameState.party.filter(p => p.active && p.currentHP > 0).forEach(p => {
        p._trailblazerBonus = 5;
      });
      addCombatLog('🦌 ' + member.name.toUpperCase() + ' — TRAILBLAZER!', 'skill');
      addCombatLog('Party SPD increased for 2 turns!', 'info');
      battle.narrative = member.name + " leads the party forward!";
      return true;
    }
  }

  if (member.id === 'aisyah') {
    if (skill === 'coup_de_grace') {
      const hp = Number(boss.currentHP ?? boss.hp ?? 0);
      const maxHp = Number(boss.maxHP ?? boss.hp ?? 1);
      // Coup de Grace is an execution move: only available when the target
      // is below 25% HP. Otherwise it does not fire and normal attacks remain.
      if (hp > maxHp * 0.25) return false;
      const roll = rollDie(20) + getModifier(Number(member.stats.str) || 10);
      const base = Math.max(1, Number(member.stats.dex) || 10);
      const damage = Math.max(1, Math.floor(base * 2.5) + rollDie(8));
      boss.currentHP = Math.max(0, hp - damage);
      boss.hp = boss.currentHP;
      addCombatLog('🗡️ ' + member.name.toUpperCase() + ' — COUP DE GRACE!', 'skill');
      addCombatLog(boss.name + ' takes ' + damage + ' execution damage.', 'damage');
      battle.narrative = member.name + ' strikes the weakened enemy with Coup de Grace!';
      return true;
    }
  }

  if (member.id !== 'zaki') return false;

  if (skill === 'battle_cry' && member.currentMP >= 15) {
    spend(15);
    gameState.party.filter(p => p.active && p.currentHP > 0).forEach(p => {
      p._battleCryBonus = 3;
      p._battleCryBonusTurns = 2;
    });
    addCombatLog('📢 ' + member.name.toUpperCase() + ' — BATTLE CRY!', 'skill');
    addCombatLog('Party ATK +3 for 2 turns!', 'info');
    battle.narrative = member.name + ' rallies the party!';
    return true;
  }

  if (skill === 'iron_will' && member.currentMP >= 15) {
    spend(15);
    member._defBonus = 4;
    member._defBonusTurns = 2;
    addCombatLog('🛡️ ' + member.name.toUpperCase() + ' — IRON WILL!', 'skill');
    addCombatLog(member.name + ' DEF +4!', 'info');
    battle.narrative = member.name + ' braces for the incoming attack.';
    return true;
  }

  if (skill === 'vanguard_charge' && member.currentMP >= 20) {
    spend(20);
    const effective = codexEffectiveStats(member.id, member.stats);
    const atkMod = getModifier(effective.atk) + Number(member._battleCryBonus || 0);
    const roll = rollDie(20);
    let dmg;
    if (roll === 20) {
      dmg = rollDice(3,10) * 2 + codexCombatAttackBonus(member.id);
      addCombatLog('🐎 ' + member.name.toUpperCase() + ' — VANGUARD CHARGE! CRITICAL ' + dmg + ' damage!', 'skill');
    } else {
      dmg = Math.max(1, rollDice(3,10) + atkMod);
      addCombatLog('🐎 ' + member.name.toUpperCase() + ' — VANGUARD CHARGE! ' + dmg + ' damage!', 'skill');
    }
    boss.hp = Math.max(0, boss.hp - dmg);
    battle.narrative = member.name + ' charges through the enemy line!';
    return true;
  }

  return false;
}


function executeAldricSkill(member, skill, battle) {
  if (!member || !battle || !battle.active || member.id !== 'aldric') return false;
  const boss = battle.boss;

  if (skill === 'Guard the Line' && member.currentMP >= 15) {
    member.currentMP = Math.max(0, member.currentMP - 15);
    member._defBonus = 5;
    member._defBonusTurns = 2;
    addCombatLog('🧱 ' + member.name.toUpperCase() + ' — GUARD THE LINE!', 'skill');
    addCombatLog(member.name + ' DEF +5 for 2 turns.', 'info');
    battle.narrative = member.name + ' hardens his stance and holds the line.';
    return true;
  }

  if (skill === 'Second Wind' && member.currentMP >= 20) {
    member.currentMP = Math.max(0, member.currentMP - 20);
    const heal = rollDice(2, 8) + 8;
    member.currentHP = Math.min(Number(member.stats?.maxHP || 1), member.currentHP + heal);
    addCombatLog('🌬️ ' + member.name.toUpperCase() + ' — SECOND WIND!', 'skill');
    addCombatLog(member.name + ' recovers ' + heal + ' HP.', 'info');
    battle.narrative = member.name + ' steadies himself — he no longer waits to be rescued.';
    return true;
  }

  if (skill === 'Unbroken Resolve' && member.currentMP >= 30) {
    member.currentMP = Math.max(0, member.currentMP - 30);
    const hpRatio = Number(member.currentHP || 0) / Number(member.stats?.maxHP || 1);
    let dmg = rollDice(4, 10) + codexCombatAttackBonus(member.id) + Number(member._battleCryBonus || 0);
    if (hpRatio > 0 && hpRatio <= 0.4) dmg = Math.round(dmg * 1.5);
    boss.hp = Math.max(0, boss.hp - dmg);
    addCombatLog('⚔️ ' + member.name.toUpperCase() + ' — UNBROKEN RESOLVE! ' + dmg + ' damage' +
      (hpRatio <= 0.4 ? ' (a choice made and kept)' : '') + '!', 'skill');
    battle.narrative = member.name + ' refuses to become the echo — a choice made and kept.';
    return true;
  }

  return false;
}

function executeWrenSkill(member, skill, battle) {
  if (!member || !battle || !battle.active || member.id !== 'wren') return false;
  const party = gameState.party || [];

  if (skill === 'Quiet Conviction' && member.currentMP >= 15) {
    const afflictions = getAfflictions();
    const record = afflictions.find(a => {
      const ally = party.find(p => p.id === a.memberId && p.active && p.currentHP > 0);
      return !!ally;
    });
    if (!record) return false;
    member.currentMP = Math.max(0, member.currentMP - 15);
    const ally = party.find(p => p.id === record.memberId);
    codexCureAffliction(record.memberId, record.afflictionId, false);
    addCombatLog('👁️ ' + member.name.toUpperCase() + ' — QUIET CONVICTION!', 'skill');
    addCombatLog(member.name + ' recognizes the Closed Eye\'s hold on ' + (ally ? ally.name : 'an ally') + ' and lifts it.', 'info');
    battle.narrative = member.name + ' understands this better than anyone — and lifts it.';
    return true;
  }

  if (skill === 'Sanctuary Ward' && member.currentMP >= 20) {
    member.currentMP = Math.max(0, member.currentMP - 20);
    party.filter(p => p.active && p.currentHP > 0).forEach(p => {
      p._mitigation = 8;
      p._mitigationTurns = 2;
    });
    addCombatLog('🛡️ ' + member.name.toUpperCase() + ' — SANCTUARY WARD!', 'skill');
    addCombatLog('A ward built from what\'s left of her faith protects the party.', 'info');
    battle.narrative = member.name + ' raises a ward around the party.';
    return true;
  }

  if (skill === 'Last Rites' && member.currentMP >= 35) {
    member.currentMP = Math.max(0, member.currentMP - 35);
    let healedAny = false;
    party.filter(p => p.active && p.currentHP > 0).forEach(p => {
      const heal = rollDice(3, 8) + 10;
      const before = p.currentHP;
      p.currentHP = Math.min(Number(p.stats?.maxHP || 1), p.currentHP + heal);
      if (p.currentHP > before) healedAny = true;
    });
    addCombatLog('✨ ' + member.name.toUpperCase() + ' — LAST RITES!', 'skill');
    addCombatLog('The last thing she still believes is worth doing. The party is restored.', 'info');
    battle.narrative = member.name + ' pours everything she has left into the party.';
    return healedAny;
  }

  return false;
}

function executeJoelSkill(member, skill, battle) {
  if (!member || !battle || !battle.active || member.id !== 'joel') return false;
  if (skill === 'divine_protection' && member.currentMP >= 20) {
    member.currentMP = Math.max(0, member.currentMP - 20);
    gameState.party.filter(p => p.active && p.currentHP > 0).forEach(p => {
      p._mitigation = 6;
      p._mitigationTurns = 2;
    });
    addCombatLog('🛡️ ' + member.name.toUpperCase() + ' — DIVINE PROTECTION!', 'skill');
    addCombatLog('The party is shielded!', 'info');
    battle.narrative = member.name + ' raises his shield and protects the party!';
    return true;
  }
  return false;
}


function executeElizSkill(member, skill, battle) {
  if (!member || !battle || !battle.active || member.id !== 'eliz') return false;
  const party = gameState.party || [];

  if (skill === 'resurrection' && member.currentMP >= 30) {
    const target = party.find(p => p.currentHP <= 0);
    if (!target) return false;

    member.currentMP = Math.max(0, member.currentMP - 30);
    target.currentHP = Math.max(1, Math.floor((Number(target.stats?.maxHP || 1)) * 0.35));
    target._justResurrected = true;

    addCombatLog('✨ ' + member.name.toUpperCase() + ' — RESURRECTION!', 'skill');
    addCombatLog(target.name + ' returns to the battle!', 'info');
    battle.narrative = member.name + ' calls a fallen ally back to life!';
    return true;
  }

  if (skill === 'heal' && member.currentMP >= 15) {
    const target = party
      .filter(p => p.currentHP > 0 && p !== member)
      .sort((a,b) => (a.currentHP/a.stats.maxHP) - (b.currentHP/b.stats.maxHP))[0];

    if (!target) return false;

    member.currentMP = Math.max(0, member.currentMP - 15);
    const heal = Math.max(1, Math.floor(Number(target.stats?.maxHP || 1) * 0.25));
    target.currentHP = Math.min(Number(target.stats?.maxHP || 1), target.currentHP + heal);

    addCombatLog('💚 ' + member.name.toUpperCase() + ' — HEAL!', 'skill');
    addCombatLog(target.name + ' recovers ' + heal + ' HP!', 'info');
    battle.narrative = member.name + ' restores ' + target.name + '!';
    return true;
  }

  return false;
}


function initializeSanSpellbookV1() {
  const san = (gameState.party || []).find(p => p.id === 'san');
  if (!san) return;

  // Codex progression uses the main character level stored in gameState.
  // Party members inherit that progression rather than carrying a separate level.
  const level = Number(gameState.level || 1);
  const known = getSanKnownSpells(level);
  san.spellbook = known.map(s => s.id);

  // Keep the compact four-button layout. Newly unlocked spells are added
  // automatically until the prepared list is full.
  if (!Array.isArray(san.preparedSpells) || !san.preparedSpells.length) {
    san.preparedSpells = known.slice(0, 4).map(s => s.id);
  } else {
    // Preserve the player's current prepared choices, then fill open slots
    // with newly unlocked spells.
    san.preparedSpells = san.preparedSpells.filter(id => known.some(s => s.id === id));

    // At higher levels, keep the compact UI focused on San's newest tools.
    // This is intentionally automatic for the ADHD-friendly hands-off flow;
    // a full manual spellbook/selection screen can be added later.
    if (known.length > 4) {
      san.preparedSpells = known.slice(-4).map(s => s.id);
    } else {
      known.forEach(spell => {
        if (san.preparedSpells.length < 4 &&
            !san.preparedSpells.includes(spell.id)) {
          san.preparedSpells.push(spell.id);
        }
      });
    }
  }
}


function sanSpellById(id) {
  const all = Object.values(SAN_SPELLBOOK_V1).flat();
  return all.find(s => s.id === id) || null;
}




function mountSanSpellUIV1() {
  const san = (gameState.party || []).find(p => p.id === 'san');
  if (!san) return;

  // Prefer an explicitly marked San action area if present.
  let container = document.querySelector('[data-san-actions]');
  if (!container) {
    // Otherwise find the existing combat action area containing San's name.
    const candidates = Array.from(document.querySelectorAll(
      '#combat-screen .actions, #combat-screen .action-buttons, .combat-actions, .action-buttons, .battle-actions'
    ));
    container = candidates[0] || null;
  }
  if (!container) return;

  container.setAttribute('data-san-actions', 'true');
  renderSanSpellButtonsV1(container);
}

function renderSanSpellButtonsV1(container) {
  if (!container) return;
  const spells = getSanPreparedSpellDataV1();
  container.querySelectorAll('.san-spell-v1').forEach(el => el.remove());

  spells.forEach(spell => {
    const button = document.createElement('button');
    button.className = 'san-spell-v1';
    button.type = 'button';
    button.innerHTML = '<span>' + spell.emoji + '</span> <strong>' +
      spell.name + '</strong> <small>' + spell.mp + ' MP</small>';
    button.disabled = Number((gameState.party || []).find(p => p.id === 'san')?.currentMP || 0) < spell.mp;
    button.addEventListener('click', () => {
      if (castSanSpellV1(spell.id)) renderSanSpellButtonsV1(container);
    });
    container.appendChild(button);
  });
}

function getSanPreparedSpellDataV1() {
  const san = (gameState.party || []).find(p => p.id === 'san');
  if (!san) return [];
  initializeSanSpellbookV1();
  return (san.preparedSpells || [])
    .map(id => sanSpellById(id))
    .filter(Boolean);
}

function castSanSpellV1(spellId, targetId) {
  const san = (gameState.party || []).find(p => p.id === 'san');
  const battle = gameState.battleState;
  const spell = sanSpellById(spellId);

  if (!san || !battle || !spell) return false;
  if (Number(san.currentMP || 0) < Number(spell.mp || 0)) {
    addCombatLog('Not enough MP for ' + spell.name + '!', 'info');
    return false;
  }

  const target = targetId
    ? (gameState.party || []).find(p => p.id === targetId)
    : null;

  san.currentMP = Math.max(0, Number(san.currentMP || 0) - Number(spell.mp || 0));

  if (spell.type === 'defensive') {
    san._arcaneWardTurns = 2;
    addCombatLog(spell.emoji + ' ' + spell.name + ' — San is protected!', 'skill');
    battle.narrative = 'San casts ' + spell.name + '!';
    return true;
  }

  // Use the existing battle damage function where available.
  // The exact boss object varies by build, so resolve the active enemy safely.
  const boss = battle.boss || battle.enemy || gameState.boss;
  if (!boss) return false;

  const attackPower = Number(san.stats?.magicPower || san.stats?.magic || san.stats?.attack || 20);
  const damage = Math.max(1, Math.floor(attackPower * Number(spell.power || 1)));

  if (typeof damageBoss === 'function') {
    damageBoss(damage);
  } else if (typeof dealDamageToBoss === 'function') {
    dealDamageToBoss(damage);
  } else if ('hp' in boss) {
    boss.hp = Math.max(0, Number(boss.hp || 0) - damage);
  }

  addCombatLog(spell.emoji + ' ' + spell.name + ' — ' + damage + ' damage!', 'skill');
  battle.narrative = 'San casts ' + spell.name + '!';
  return true;
}
function aiAction(member) {
  initializeSanSpellbookV1();
  const battle = gameState.battleState;
  if (!battle || !battle.active || !member) return;
  const boss = battle.boss;

  // Companion AI decision layer.
  const decision = companionAIAction(member, battle);
  if (decision && decision.type === 'item') {
    const potions = getPotions();
    const def = CODEX_POTION_DEFS[decision.item];
    if (def && Number(potions[decision.item] || 0) > 0) {
      potions[decision.item] -= 1;
      const target = gameState.party.find(p => p.id === decision.targetId) || member;
      const wasFallen = target.currentHP <= 0;
      const gains = [];
      if (def.restoreHP) {
        healPartyMember(target.id, def.restoreHP);
        gains.push('+' + def.restoreHP + ' HP');
      }
      if (def.restoreMP) {
        restoreMP(target.id, def.restoreMP);
        gains.push('+' + def.restoreMP + ' MP');
      }
      const verb = wasFallen ? ' uses a ' + def.name + ' to revive ' : ' uses a ' + def.name + ' on ';
      addCombatLog(def.icon + ' ' + member.name + verb + target.name +
        ' (' + gains.join(' and ') + ')!', 'heal');
      battle.narrative = member.name + ' uses a ' + def.name + '.';
      return;
    }
  }
  if (decision && decision.type === 'skill') {
    if (typeof executeCompanionSkill === 'function' &&
        executeCompanionSkill(member, decision.skill, battle)) return;
    if (typeof executeJoelSkill === 'function' &&
        executeJoelSkill(member, decision.skill, battle)) return;
    if (typeof executeElizSkill === 'function' &&
        executeElizSkill(member, decision.skill, battle)) return;
    if (typeof executeAldricSkill === 'function' &&
        executeAldricSkill(member, decision.skill, battle)) return;
    if (typeof executeWrenSkill === 'function' &&
        executeWrenSkill(member, decision.skill, battle)) return;
  }

  const narrativeByRole = {
    senedra: member.name + ' releases a rapid volley of arrows!',
    joel: member.name + ' charges forward, shield raised — Shield Wall!',
    aisyah: member.name + ' darts forward with both blades ready!',
    mezstorm: member.name + ' gathers arcane energy!',
    eliz: member.name + ' raises her healing power!',
    zaki: member.name + ' surges forward with his weapon!'
  };
  battle.narrative = narrativeByRole[member.id] || member.name + ' acts.';

  // AI logic based on role
  if (member.role === 'Healer') {
    const allies = getActiveParty().sort((a, b) => a.currentHP / a.stats.maxHP - b.currentHP / b.stats.maxHP);
    const lowest = allies[0];
    if (lowest && lowest.currentHP / lowest.stats.maxHP < 0.5 && member.currentMP >= 10) {
      const healAmount = rollDice(2, 8) + 5 + getModifier(member.stats.mag);
      spendMP(member.id, 10);
      healPartyMember(lowest.id, healAmount);
      addCombatLog(member.name + ' casts Heal on ' + lowest.name + ' for ' + healAmount + ' HP!', 'heal');
      return;
    }
    const dead = gameState.party.find(p =>
      p.currentHP === 0 &&
      p.active &&
      p.id !== 'eliz' &&
      p.id !== 'soel'
    );
    if (dead && member.currentMP >= 40) {
      spendMP(member.id, 40);
      dead.currentHP = Math.floor(dead.stats.maxHP * 0.3);
      addCombatLog(member.name + ' casts Resurrect on ' + dead.name + '! They return with ' + dead.currentHP + ' HP!', 'heal');
      return;
    }
  }

  if (member.role === 'Paladin') {
    const allies = getActiveParty().sort((a, b) => a.currentHP / a.stats.maxHP - b.currentHP / b.stats.maxHP);
    const lowest = allies[0];
    if (lowest && lowest.currentHP / lowest.stats.maxHP < 0.4 && member.currentMP >= 20) {
      spendMP(member.id, 20);
      addCombatLog(member.name + ' casts Divine Protection! All allies are shielded!', 'info');
      return;
    }
  }

  if (member.id === 'mezstorm') {
    initializeMezstormSpellbookV1();
    const mezLevel = Number(gameState.level || 1);

    // Dedicated v12.56 AoE test: use the first known multi-target spell and
    // apply it to all three real Road Wisp test targets.
    if (battle.mezstormAoETest && Array.isArray(battle.aoeTargets) && battle.aoeTargets.length >= 3) {
      const aoeSpell = battle.mezstormAoESpellId
        ? mezstormSpellById(battle.mezstormAoESpellId)
        : getMezstormKnownSpells(mezLevel).find(s => s.type === 'multi');
      if (aoeSpell && member.currentMP >= aoeSpell.mp) {
        spendMP('mezstorm', aoeSpell.mp);
        const effectiveMez = codexEffectiveStats('mezstorm', member.stats || {});
        const magMod = getModifier(effectiveMez.magic);
        const roll = rollDie(20);
        const total = roll + magMod;
        const baseDamage = Math.max(1, Math.floor(Number(effectiveMez.magic || 10) * Number(aoeSpell.power || 1)));
        if (roll === 20 || total >= Math.max(...battle.aoeTargets.map(t => t.ac))) {
          const dmg = roll === 20 ? baseDamage * 2 : baseDamage;
          battle.aoeTargets.forEach(t => { t.hp = Math.max(0, t.hp - dmg); });
          addCombatLog((roll === 20 ? 'CRITICAL! ' : '') + aoeSpell.emoji + ' Mezstorm casts ' + aoeSpell.name + ' for ' + dmg + ' damage to ALL 3 targets!', roll === 20 ? 'crit' : 'damage');
        } else {
          addCombatLog("Mezstorm's " + aoeSpell.name + ' misses all three targets!', 'info');
        }
        battle.boss = battle.aoeTargets[0];
        return;
      }
    }
    const thunder = mezstormSpellById('thunder_strike');
    const lightning = mezstormSpellById('lightning_bolt');
    const stormSpell = (mezLevel >= 3 && thunder && member.currentMP >= thunder.mp)
      ? thunder
      : lightning;

    if (stormSpell && member.currentMP >= stormSpell.mp) {
      spendMP('mezstorm', stormSpell.mp);
      const effectiveMez = codexEffectiveStats('mezstorm', member.stats || {});
      const magMod = getModifier(effectiveMez.magic);
      const roll = rollDie(20);
      const total = roll + magMod;
      if (roll === 20) {
        const dmg = Math.max(1, Math.floor(Number(effectiveMez.magic || 10) * stormSpell.power)) * 2;
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog('CRITICAL! ' + stormSpell.emoji + ' Mezstorm casts ' + stormSpell.name + ' for ' + dmg + ' damage!', 'crit');
      } else if (total >= boss.ac) {
        const dmg = Math.max(1, Math.floor(Number(effectiveMez.magic || 10) * stormSpell.power));
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog(stormSpell.emoji + ' Mezstorm casts ' + stormSpell.name + ' for ' + dmg + ' damage!', 'damage');
      } else {
        addCombatLog("Mezstorm's " + stormSpell.name + ' misses!', 'info');
      }
      return;
    }
  }

  const effectiveMember = codexEffectiveStats(member.id, member.stats);
  // _battleCryBonus (Zaki's Battle Cry) was previously set but never read —
  // party attacks are now actually stronger while it's active.
  const atkMod = getModifier(effectiveMember.atk) + Number(member._battleCryBonus || 0);
  const roll = rollDie(20);
  const total = roll + atkMod;

  if (roll === 20) {
    const dmg = rollDice(2, 6) * 2 + codexCombatAttackBonus(member.id);
    boss.hp = Math.max(boss.hp - dmg, 0);
    addCombatLog(member.name + ' — Attack — CRITICAL ' + dmg + ' damage', 'crit');
  } else if (total >= boss.ac) {
    const dmg = rollDice(2, 6) + atkMod;
    boss.hp = Math.max(boss.hp - dmg, 0);
    addCombatLog(member.name + ' — Attack — ' + dmg + ' damage', 'damage');
  } else {
    addCombatLog(member.name + ' — Attack — Miss', 'info');
  }
}

function bossAction() {
  const battle = gameState.battleState;
  if (!battle || !battle.active) return;

  const boss = battle.boss;
  const phase = boss.phases[boss.phaseIndex] || boss.phases[0];
  const activeParty = getActiveParty();

  if (activeParty.length === 0) {
    battle.active = false;
    battle.winner = 'boss';
    return;
  }

  const target = activeParty[Math.floor(Math.random() * activeParty.length)];
  const rawDamage = Math.max(1, (phase.damage || 1) + rollDie(6));
  // Was previously only equipment-based. _defBonus (Iron Will) and
  // _mitigation (Divine Protection / Sanctuary Ward) were being SET by
  // their skills but never actually READ anywhere — those buffs were
  // cosmetic-only. Now they actually reduce incoming damage.
  const defenseBonus = codexCombatDefenseBonus(target.id) +
    Number(target._defBonus || 0) + Number(target._mitigation || 0);
  const dmg = Math.max(1, rawDamage - defenseBonus);

  damagePartyMember(target.id, dmg);
  addCombatLog(boss.name + ' — Signature Strike — ' + target.name + ' takes ' + dmg + ' damage' + (defenseBonus > 0 ? ' (DEF -' + defenseBonus + ')' : ''), 'damage');

  if (target.currentHP <= 0) {
    addCombatLog(target.name + ' has fallen!', 'damage');
  }

  if (getActiveParty().length === 0) {
    battle.active = false;
    battle.winner = 'boss';
  }
}


function getCurrentBattleMember() {
  const battle = gameState.battleState;
  if (!battle || !battle.turnOrder.length) return null;
  const turn = battle.turnOrder[battle.turnIndex];
  return turn ? getPartyMember(turn.id) : null;
}

function advanceBattleTurn() {
  const battle = gameState.battleState;
  if (!battle || !battle.active) return;

  const order = battle.turnOrder;
  if (!order.length) {
    battle.active = false;
    battle.winner = 'boss';
    renderBattle();
    return;
  }

  let attempts = 0;
  do {
    battle.turnIndex = (battle.turnIndex + 1) % order.length;
    if (battle.turnIndex === 0) {
      battle.round++;
      // This flag is named "ThisRound" (battle._elizHealUsedThisRound) but
      // was never actually cleared anywhere, which silently turned it into
      // a once-per-battle flag — Eliz could only ever heal a single time in
      // an entire fight. Reset it here so it behaves as its name promises.
      battle._elizHealUsedThisRound = false;

      // Timed party buffs (Battle Cry / Iron Will / Divine Protection /
      // Sanctuary Ward) tick down once per round and clear when expired.
      // These were previously set once and never removed — now they
      // actually respect the "2 turns" duration their flavor text promises.
      (gameState.party || []).forEach(p => {
        if (p._battleCryBonusTurns > 0 && --p._battleCryBonusTurns <= 0) {
          p._battleCryBonus = 0;
        }
        if (p._defBonusTurns > 0 && --p._defBonusTurns <= 0) {
          p._defBonus = 0;
        }
        if (p._mitigationTurns > 0 && --p._mitigationTurns <= 0) {
          p._mitigation = 0;
        }
      });
    }
    attempts++;
    const member = getCurrentBattleMember();
    if (member && member.currentHP > 0) return;
  } while (attempts <= order.length);

  battle.active = false;
  battle.winner = 'boss';
  addCombatLog('=== The party has fallen... ===', 'damage');
  renderBattle();
}

function nextTurn() {
  const battle = gameState.battleState;
  if (!battle || !battle.active) return;

  // Advance exactly once to the next living actor.
  advanceBattleTurn();
  if (!battle.active) return;

  const current = getCurrentBattleMember();
  if (!current) return;

  // San's turn is a hard pause. Nothing happens until the player chooses.
  if (current.id === 'san') {
    gameState.battleInputLocked = false;
    battle.waitingForPlayer = true;
    battle.narrative = 'San watches the battlefield. What will she do?';
    renderBattle();
    return;
  }

  battle.waitingForPlayer = false;
  gameState.battleInputLocked = true;
  battle.narrative = current.name + ' acts.';
  renderBattle();

  setTimeout(() => {
    if (!battle.active) return;

    aiAction(current);

    if (battle.boss.hp <= 0) {
      battle.boss.hp = 0;
      if (battle.grind) {
        finishGrindingBattle();
        return;
      }
      battle.active = false;
      battle.winner = 'party';
      codexAwardBossLoot(battle.chapterId, battle.boss && battle.boss.name);
      battle.waitingForPlayer = false;
      gameState.battleInputLocked = false;
      addCombatLog('=== ' + battle.boss.name + ' has been defeated! ===', 'crit');
      renderBattle();
      return;
    }

    if (!battle.active) {
      renderBattle();
      return;
    }

    renderBattle();

    // The next call advances once. If it reaches San, it stops there.
    gameState.battleInputLocked = false;
    nextTurn();
  }, 650);
}

function playerAction(actionType, spellIndex) {
  const battle = gameState.battleState;
  if (!battle || !battle.active || gameState.battleInputLocked) return;

  const current = getCurrentBattleMember();
  if (!current || current.id !== 'san' || current.currentHP <= 0) return;

  const san = current;
  const boss = battle.boss;

  gameState.battleInputLocked = true;

  const finishPlayerAction = () => {
    if (battle.boss.hp <= 0) {
      battle.boss.hp = 0;
      if (battle.grind) {
        finishGrindingBattle();
        return;
      }
      battle.active = false;
      battle.winner = 'party';
      codexAwardBossLoot(battle.chapterId, battle.boss && battle.boss.name);
      battle.waitingForPlayer = false;
      gameState.battleInputLocked = false;
      addCombatLog('=== ' + battle.boss.name + ' has been defeated! ===', 'crit');
      renderBattle();
      return;
    }

    renderBattle();

    setTimeout(() => {
      if (!battle.active) return;

      bossAction();

      if (!battle.active) {
        gameState.battleInputLocked = false;
        renderBattle();
        return;
      }

      renderBattle();
      gameState.battleInputLocked = false;
      nextTurn();
    }, 800);
  };

  if (actionType === 'attack') {
    const effectiveSan = codexEffectiveStats('san', san.stats);
    const magMod = getModifier(effectiveSan.magic);
    const roll = rollDie(20);
    const total = roll + magMod;

    showDice(roll, magMod, total, 'Firebolt', () => {
      if (roll === 20) {
        const dmg = rollDice(2, 6) * 2 + codexCombatMagicBonus('san');
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog('CRITICAL! San deals ' + dmg + ' damage with Firebolt!', 'crit');
      } else if (total >= boss.ac) {
        const dmg = rollDice(2, 6) + magMod;
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog('San hits ' + boss.name + ' with Firebolt for ' + dmg + ' damage!', 'damage');
      } else {
        addCombatLog('San misses ' + boss.name + '!', 'info');
      }
      finishPlayerAction();
    });

  } else if (actionType === 'mezSpell' && spellIndex !== undefined) {
    const spell = mezstormSpellById(spellIndex);
    const mez = (gameState.party || []).find(p => p.id === 'mezstorm');
    if (!spell || !mez || !spendMP('mezstorm', spell.mp || 0)) {
      gameState.battleInputLocked = false;
      addCombatLog('Not enough MP!', 'info');
      renderBattle();
      return;
    }
    const effectiveMez = codexEffectiveStats('mezstorm', mez.stats || {});
    const magMod = getModifier(effectiveMez.magic);
    const roll = rollDie(20);
    const total = roll + magMod;
    showDice(roll, magMod, total, spell.name, () => {
      const baseDamage = Math.max(1, Math.floor(
        Number(effectiveMez.magic || 10) * Number(spell.power || 1)
      ));
      if (roll === 20) {
        const dmg = baseDamage * 2;
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog('CRITICAL! ' + spell.emoji + ' Mezstorm casts ' + spell.name + ' for ' + dmg + ' damage!', 'crit');
      } else if (total >= boss.ac) {
        const dmg = baseDamage;
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog(spell.emoji + ' Mezstorm casts ' + spell.name + ' on ' + boss.name + ' for ' + dmg + ' damage!', 'damage');
      } else {
        addCombatLog("Mezstorm's " + spell.name + ' misses!', 'info');
      }
      finishPlayerAction();
    });

  } else if (actionType === 'sanSpell' && spellIndex !== undefined) {
    const spell = sanSpellById(spellIndex);
    if (!spell || !spendMP('san', spell.mp || 0)) {
      gameState.battleInputLocked = false;
      addCombatLog('Not enough MP!', 'info');
      renderBattle();
      return;
    }

    if (spell.type === 'defensive') {
      san._arcaneWardTurns = 2;
      addCombatLog(spell.emoji + ' San casts ' + spell.name + '!', 'skill');
      finishPlayerAction();
      return;
    }

    const effectiveSan = codexEffectiveStats('san', san.stats);
    const magMod = getModifier(effectiveSan.magic);
    const roll = rollDie(20);
    const total = roll + magMod;

    showDice(roll, magMod, total, spell.name, () => {
      const baseDamage = Math.max(1, Math.floor(
        Number(effectiveSan.magic || 10) * Number(spell.power || 1)
      ));

      if (roll === 20) {
        const dmg = baseDamage * 2;
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog('CRITICAL! ' + spell.emoji + ' San casts ' + spell.name + ' for ' + dmg + ' damage!', 'crit');
      } else if (total >= boss.ac) {
        const dmg = baseDamage;
        boss.hp = Math.max(boss.hp - dmg, 0);
        addCombatLog(spell.emoji + ' San casts ' + spell.name + ' on ' + boss.name + ' for ' + dmg + ' damage!', 'damage');
      } else {
        addCombatLog('San\'s ' + spell.name + ' misses!', 'info');
      }
      finishPlayerAction();
    });

  } else if (actionType === 'skill' && spellIndex !== undefined) {
    const spell = san.spells && san.spells[spellIndex];
    if (!spell || !spendMP('san', spell.cost || 0)) {
      gameState.battleInputLocked = false;
      addCombatLog('Not enough MP!', 'info');
      renderBattle();
      return;
    }

    if (spell.type === 'attack') {
      const parts = spell.damage.split('d');
      const count = parseInt(parts[0], 10);
      const sides = parseInt(parts[1], 10);
      const effectiveSan = codexEffectiveStats('san', san.stats);
      const magMod = getModifier(effectiveSan.magic);
      const roll = rollDie(20);
      const total = roll + magMod;

      showDice(roll, magMod, total, spell.name, () => {
        if (roll === 20) {
          const dmg = rollDice(count, sides) * 2;
          boss.hp = Math.max(boss.hp - dmg, 0);
          addCombatLog('CRITICAL! San casts ' + spell.name + ' for ' + dmg + ' damage!', 'crit');
        } else if (total >= boss.ac) {
          const dmg = rollDice(count, sides) + magMod;
          boss.hp = Math.max(boss.hp - dmg, 0);
          addCombatLog('San casts ' + spell.name + ' on ' + boss.name + ' for ' + dmg + ' damage!', 'damage');
        } else {
          addCombatLog('San\'s ' + spell.name + ' misses!', 'info');
        }
        finishPlayerAction();
      });
    } else {
      addCombatLog('San casts ' + spell.name + '!', 'info');
      finishPlayerAction();
    }

  } else if (actionType === 'defend') {
    addCombatLog('San takes a defensive stance!', 'info');
    finishPlayerAction();

  } else if (actionType === 'useItem' && spellIndex) {
    const potions = getPotions();
    const def = CODEX_POTION_DEFS[spellIndex];
    if (!def || !(Number(potions[spellIndex]) > 0)) {
      gameState.battleInputLocked = false;
      addCombatLog('No ' + (def ? def.name : 'item') + ' left!', 'info');
      renderBattle();
      return;
    }
    potions[spellIndex] -= 1;
    // Apply both HP and MP restoration if the item grants both (e.g. the
    // Codex Elixir), instead of only the first that happens to be truthy.
    const gains = [];
    if (def.restoreHP) {
      healPartyMember('san', def.restoreHP);
      gains.push('+' + def.restoreHP + ' HP');
    }
    if (def.restoreMP) {
      restoreMP('san', def.restoreMP);
      gains.push('+' + def.restoreMP + ' MP');
    }
    addCombatLog(def.icon + ' San uses a ' + def.name + ' and recovers ' + gains.join(' and ') + '!', 'heal');
    finishPlayerAction();

  } else {
    gameState.battleInputLocked = false;
  }
}


function renderEquipmentBattlePreview() {
  const el=document.getElementById('equipmentBattlePreview');
  if(!el)return;
  const roster=['san','joel','aisyah','mezstorm','eliz','senedra','zaki'];
  const names={san:'San',joel:'Joel',aisyah:'Aisyah',mezstorm:'Mezstorm',eliz:'Eliz',senedra:'Senedra',zaki:'Zaki'};
  el.innerHTML=roster.map(id=>{
    const b=codexEquipmentBonus(id);
    return '<div class="equipped-row"><strong>'+names[id]+'</strong> — '+
      'ATK +'+b.atk+' · MAG +'+b.magic+' · DEF +'+b.defense+'</div>';
  }).join('');
}


function renderPhysicalEquipmentTest() {
  const el=document.getElementById('physicalEquipmentTest');
  if(!el)return;
  const roster=['san','joel','aisyah','mezstorm','eliz','senedra','zaki'];
  const names={san:'San',joel:'Joel',aisyah:'Aisyah',mezstorm:'Mezstorm',eliz:'Eliz',senedra:'Senedra',zaki:'Zaki'};
  el.innerHTML=roster.map(id=>{
    const bonus=codexCombatAttackBonus(id);
    const sample=codexPhysicalAttackDamage(id,10);
    return '<div class="equipped-row"><strong>'+names[id]+'</strong> — '+
      'ATK bonus +'+bonus+' · sample 10 → <strong>'+sample+'</strong></div>';
  }).join('');
}


function renderVisibleCombatLog() {
  const visible = document.getElementById('visibleCombatLog');
  if (!visible) return;

  const battle = gameState.battleState;
  const lines = battle && Array.isArray(battle.log) ? battle.log.slice(-8) : [];

  visible.innerHTML = lines.length
    ? lines.map(entry =>
        '<div class="combat-log-line">' +
        String(entry.message || entry.text || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') +
        '</div>'
      ).join('')
    : 'Battle messages will appear here.';
  visible.scrollTop = visible.scrollHeight;
}


function renderBattle() {
  renderVisibleCombatLog();
  const battle = gameState.battleState;
  const container = document.getElementById('battleContent');

  if (!battle) {
    container.innerHTML = '<p style="text-align:center;color:var(--parchment-dark);padding:40px;">Select a quest with a boss battle from the Dashboard to begin combat.</p>';
    return;
  }

  const boss = battle.boss;
  const phase = boss.phases[boss.phaseIndex] || boss.phases[0];
  const hpPercent = Math.max(0, Math.min(100, (boss.hp / boss.maxHP) * 100));
  const currentTurn = battle.turnOrder[battle.turnIndex];
  const currentMember = getCurrentBattleMember();

  let html = '<div class="battle-arena">';

  html += '<div class="battle-v2-header">';
  html += '<div class="battle-v2-round">ROUND ' + Number(battle.round || 1) + '</div>';
  html += '<div class="battle-v2-turn">' +
    (currentMember ? (currentMember.name + (currentMember.id === 'san' ? ' — YOUR TURN' : ' — ACTING')) : 'Battle') +
    '</div>';
  html += '</div>';

  // Turn order remains informational only; portraits make it readable at a glance.
  html += '<div class="battle-turn-order" aria-label="Turn order">';
  (battle.turnOrder || []).forEach(turn => {
    const member = getPartyMember(turn.id);
    if (!member) return;
    const active = currentTurn && currentTurn.id === turn.id;
    const dead = member.currentHP <= 0;
    html += '<div class="turn-chip ' + (active ? 'active ' : '') + (dead ? 'dead' : '') + '" title="' +
      String(member.name || '') + '">' +
      safeImage(getPartyArt(member), member.name + ' turn portrait', 'turn-chip-portrait', member.icon) +
      '</div>';
  });
  html += '<div class="turn-chip turn-chip-boss" title="' + String(boss.name || 'Boss') + '">' +
    safeImage(getBossArt(battle.chapterId), boss.name + ' turn portrait', 'turn-chip-portrait', boss.icon) +
    '</div>';
  html += '</div>';

  // Boss section
  html += '<div class="boss-section v2-boss">';
  const bossArt = getBossArt(battle.chapterId);
  html += '<div class="boss-avatar">' +
    safeImage(bossArt, boss.name, 'boss-portrait', boss.icon) +
    '</div>';
  html += '<div class="boss-name">' + boss.name + '</div>';
  html += '<div class="boss-phase">Phase: ' + phase.name + '</div>';
  html += '<div class="boss-hp-bar"><div class="boss-hp-fill" style="width:' + hpPercent + '%"></div><div class="boss-hp-text">' + boss.hp + '/' + boss.maxHP + ' HP</div></div>';
  html += '<div style="font-size:0.8rem;color:var(--parchment-dark);margin-top:8px;">' + phase.desc + '</div>';
  if (battle.mezstormAoETest && Array.isArray(battle.aoeTargets)) {
    html += '<div style="margin-top:12px;padding:10px;border:1px solid rgba(100,180,255,.35);border-radius:8px;">';
    html += '<div style="font-size:.85rem;margin-bottom:6px;">AoE Test Targets</div>';
    battle.aoeTargets.forEach(t => {
      const pct = Math.max(0, Math.min(100, t.hp / t.maxHP * 100));
      html += '<div style="font-size:.78rem;margin:4px 0;">' + t.name + ' — ' + t.hp + '/' + t.maxHP + ' HP <span style="opacity:.75">(' + Math.round(pct) + '%)</span></div>';
    });
    html += '</div>';
  }
  html += '</div>';

  html += '<div class="companion-ai-strip"><span><strong>Companions</strong> use class AI</span><span class="companion-ai-mode">ASSISTED</span></div>';

  // Party cards
  html += '<div class="party-battle-grid">';
  gameState.party.filter(p => p.active).forEach(p => {
    const hp = Math.max(0, Number(p.currentHP) || 0);
    const mp = Math.max(0, Number(p.currentMP) || 0);
    const hpPercent = Math.max(0, Math.min(100, (hp / p.stats.maxHP) * 100));
    const mpPercent = Math.max(0, Math.min(100, (mp / p.stats.maxMP) * 100));
    const isCurrent = currentTurn && currentTurn.id === p.id;
    const isDead = hp <= 0;
    html += '<div class="battle-member ' + (isCurrent ? 'active-turn' : '') + ' ' + (isDead ? 'dead' : '') + '">';
    html += '<div class="battle-member-avatar">' +
      safeImage(getPartyArt(p), p.name + ' portrait', 'battle-portrait', p.icon) +
      '</div>';
    html += '<div class="battle-member-name">' + p.name + '</div>';
    html += '<div class="battle-member-role">' + p.role + '</div>';
    html += '<div class="battle-hp-bar"><div class="battle-hp-fill" style="width:' + hpPercent + '%"></div></div>';
    html += '<div class="battle-hp-text">HP: ' + hp + '/' + p.stats.maxHP + '</div>';
    html += '<div class="battle-mp-bar"><div class="battle-mp-fill" style="width:' + mpPercent + '%"></div></div>';
    html += '<div class="battle-mp-text">MP: ' + mp + '/' + p.stats.maxMP + '</div>';
    html += '</div>';
  });
  html += '</div>';

  // Player actions
  if (battle.active && currentMember && currentMember.id === 'san' && !gameState.battleInputLocked) {
    html += '<div class="battle-actions">';
    html += '<button class="battle-action-btn attack" onclick="playerAction(\'attack\')"><span class="battle-action-icon">⚔️</span><span class="battle-action-label">Attack</span><span class="battle-action-sub">Basic attack</span></button>';

    // San's prepared Codex spells occupy the existing compact action area.
    initializeSanSpellbookV1();
    const sanPreparedV1 = getSanPreparedSpellDataV1();
    sanPreparedV1.forEach(function(spell) {
      html += '<button class="battle-action-btn skill san-spell-v1" onclick="playerAction(\'sanSpell\', \'' +
        spell.id + '\')">' +
        '<span class="battle-action-icon">' + spell.emoji + '</span>' +
        '<span class="battle-action-label">' + spell.name + '</span>' +
        '<span class="battle-action-sub">' + spell.mp + ' MP</span></button>';
    });

    html += '<button class="battle-action-btn defend" onclick="playerAction(\'defend\')"><span class="battle-action-icon">🛡️</span><span class="battle-action-label">Defend</span><span class="battle-action-sub">Reduce damage</span></button>';
    html += '</div>';

    // Potion bar — lets San use an item on her own turn instead of attacking.
    const potions = getPotions();
    html += '<div class="battle-actions potion-bar">';
    html += '<button class="battle-action-btn item" type="button" ' +
      (potions.hpPotion > 0 ? 'onclick="playerAction(\'useItem\',\'hpPotion\')"' : 'disabled style="opacity:.4;cursor:not-allowed;"') +
      '><span class="battle-action-icon">🧪</span><span class="battle-action-label">HP Potion</span><span class="battle-action-sub">+' +
      CODEX_POTION_DEFS.hpPotion.restoreHP + ' HP · x' + potions.hpPotion + '</span></button>';
    html += '<button class="battle-action-btn item" type="button" ' +
      (potions.mpPotion > 0 ? 'onclick="playerAction(\'useItem\',\'mpPotion\')"' : 'disabled style="opacity:.4;cursor:not-allowed;"') +
      '><span class="battle-action-icon">💧</span><span class="battle-action-label">MP Potion</span><span class="battle-action-sub">+' +
      CODEX_POTION_DEFS.mpPotion.restoreMP + ' MP · x' + potions.mpPotion + '</span></button>';
    html += '<button class="battle-action-btn item" type="button" ' +
      (potions.elixir > 0 ? 'onclick="playerAction(\'useItem\',\'elixir\')"' : 'disabled style="opacity:.4;cursor:not-allowed;"') +
      '><span class="battle-action-icon">✨</span><span class="battle-action-label">Codex Elixir</span><span class="battle-action-sub">+' +
      CODEX_POTION_DEFS.elixir.restoreHP + ' HP / +' + CODEX_POTION_DEFS.elixir.restoreMP + ' MP · x' + potions.elixir + '</span></button>';
    html += '</div>';
  } else if (battle.active && currentMember && gameState.battleInputLocked) {
    html += '<div class="battle-turn-status">⚔️ ' + currentMember.name + ' takes their turn.</div>';
  }

  // Compact latest-result display. The underlying full log remains below.
  const latest = Array.isArray(battle.log) && battle.log.length ? battle.log[battle.log.length - 1] : null;
  if (latest && latest.message) {
    html += '<div class="battle-result-strip"><strong>Combat</strong> · ' +
      String(latest.message).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') +
      '</div>';
  }

  html += '<div class="battle-turn-narrative" id="battleTurnNarrative">' +
    (battle.narrative || 'The battle begins...') + '</div>';

  html += '<div class="combat-log" id="combatLog">';
  (battle.log || []).forEach(entry => {
    html += '<div class="combat-log-entry ' + entry.type + '">' + entry.message + '</div>';
  });
  html += '</div>';

  if (!battle.active) {
    if (battle.winner === 'party') {
      html += '<div style="text-align:center;margin-top:20px;">';
      html += '<h3 style="color:var(--green-accent);font-family:Cinzel,serif;">VICTORY!</h3>';
      html += '<p style="color:var(--parchment);">' + boss.name + ' has been defeated!</p>';
      if (battle.grind) {
        html += '<p style="color:var(--parchment-dark);">The road will repopulate. You can return for another encounter.</p>';
        html += '<button class="btn-quest complete" onclick="switchTab(\'explore\')" style="margin-top:12px;">Return to The Unmapped Road</button>';
      } else {
        html += '<button class="btn-quest complete" onclick="completeBattleQuest()" style="margin-top:12px;">Complete Quest</button>';
      }
      html += '</div>';
    } else {
      html += '<div style="text-align:center;margin-top:20px;">';
      html += '<h3 style="color:var(--red-accent);font-family:Cinzel,serif;">DEFEAT...</h3>';
      html += '<p style="color:var(--parchment);">The party has fallen. But bonds transcend defeat.</p>';
      html += '<button class="btn-quest" onclick="retryBattle()" style="margin-top:12px;">Try Again</button>';
      if (battle.grind) {
        html += '<button class="btn-quest complete" onclick="switchTab(\'explore\')" style="margin-top:12px;margin-left:8px;">Return to The Unmapped Road</button>';
      }
      html += '</div>';
    }
  }

  html += '</div>';
  container.innerHTML = html;
}

function completeBattleQuest() {
  const battle = gameState.battleState;
  if (!battle || battle.winner !== 'party') return;

  const chapter = GAME_DATA.chapters.find(c => c.id === battle.chapterId);
  if (chapter && chapter.quest && chapter.quest.memoryFragment) {
    gameState.memories = gameState.memories || [];
    gameState.memories.push(chapter.quest.memoryFragment);
  }

  const chapterId = battle.chapterId;
  completeQuest(chapterId);

  gameState.battleState = null;
  gameState.battleInputLocked = false;

  // Restore the active party after the battle so HP/MP do not remain in
  // their combat-only state between encounters.
  gameState.party.forEach(p => {
    if (p.active) {
      p.currentHP = p.stats.hp;
      p.currentMP = p.stats.mp;
      p.buffs = [];
      p.debuffs = [];
    }
  });

  saveGame();
  switchTab('dashboard');
}

function retryBattle() {
  const battle = gameState.battleState;
  if (!battle) return;
  if (battle.grind) {
    startGrindingBattle(battle.grindZoneId,battle.grindEncounterId);
    return;
  }
  initBattle(battle.chapterId);
}

