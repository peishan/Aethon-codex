/* ============================================================
   POST-BOOK 4 FRONTIER — v12.86
   The Unmapped Road is now a real repeatable boss zone.
   A boss appears, can be defeated for XP + gold only, then the
   road enters a 3-minute respawn cooldown before a new random
   earlier boss appears.
   ============================================================ */
const CODEX_UNMAPPED_ROAD_RESPAWN_MS = 3 * 60 * 1000;

const CODEX_UNMAPPED_ROAD_BOSS_POOL = [
  {
    id:'astral_devourer', chapterId:31, name:'Astral Devourer', icon:'👻',
    hp:120, ac:15, xp:600, gold:250,
    phaseList:[
      {name:'Material',threshold:80,ac:15,attack:'Possibility Drain',damage:12,desc:'The Devourer feeds on unrealized futures.'},
      {name:'Astral',threshold:50,ac:18,attack:'Consume Paths',damage:18,desc:'It shifts to astral form, becoming harder to hit.'},
      {name:'Void',threshold:20,ac:20,attack:'Primordial Hunger',damage:25,desc:'Desperate and ravenous, it attacks with reckless force.'}
    ]
  },
  {
    id:'infernal_tyrant', chapterId:32, name:'Infernal Tyrant', icon:'🔥',
    hp:140, ac:16, xp:650, gold:275,
    phaseList:[
      {name:'Devotion',threshold:75,ac:16,attack:'Smothering Embrace',damage:14,desc:'The Tyrant wraps the party in suffocating flame.'},
      {name:'Fury',threshold:45,ac:14,attack:'Burning Wrath',damage:22,desc:'Rejected devotion becomes destructive rage.'},
      {name:'Ashes',threshold:15,ac:18,attack:'Final Sacrifice',damage:30,desc:'The Tyrant unleashes one final destructive act.'}
    ]
  },
  {
    id:'veilshaper', chapterId:33, name:'The Veilshaper', icon:'🔮',
    hp:130, ac:17, xp:700, gold:300,
    phaseList:[
      {name:'Reflection',threshold:70,ac:17,attack:'Mirror Strike',damage:15,desc:'The Veilshaper reflects attacks through alternate realities.'},
      {name:'Possibility',threshold:40,ac:19,attack:'What Could Be',damage:20,desc:'Visions of alternate paths distract the party.'},
      {name:'Truth',threshold:10,ac:15,attack:'Absolute Reality',damage:28,desc:'The illusions fall away and raw reality strikes.'}
    ]
  },
  {
    id:'eternal_frost_queen', chapterId:34, name:'Eternal Frost Queen', icon:'❄️',
    hp:150, ac:18, xp:650, gold:275,
    phaseList:[
      {name:'Preservation',threshold:75,ac:18,attack:'Frozen Touch',damage:16,desc:'The Queen tries to preserve the party in ice.'},
      {name:'Despair',threshold:50,ac:16,attack:'Bitter Wind',damage:20,desc:'Her sorrow manifests as cutting frozen winds.'},
      {name:'Thaw',threshold:25,ac:14,attack:'Melting Rage',damage:24,desc:'As the ice melts, the Queen fights with renewed fury.'}
    ]
  },
  {
    id:'abyssal_leviathan', chapterId:35, name:'Abyssal Leviathan', icon:'🐠',
    hp:160, ac:16, xp:800, gold:320,
    phaseList:[
      {name:'Opening',threshold:112,ac:15,attack:'Opening Strike',damage:16,desc:'Abyssal Leviathan tests the party with its opening stance.'},
      {name:'Escalation',threshold:64,ac:17,attack:'Escalating Pressure',damage:24,desc:'Abyssal Leviathan grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:24,ac:19,attack:'Final Resolve',damage:34,desc:'Abyssal Leviathan fights with everything it has left.'}
    ]
  },
  {
    id:'elder_dragon_of_regret', chapterId:36, name:'Elder Dragon of Regret', icon:'🐉',
    hp:180, ac:17, xp:900, gold:360,
    phaseList:[
      {name:'Opening',threshold:126,ac:16,attack:'Opening Strike',damage:18,desc:'Elder Dragon of Regret tests the party with its opening stance.'},
      {name:'Escalation',threshold:72,ac:18,attack:'Escalating Pressure',damage:27,desc:'Elder Dragon of Regret grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:27,ac:20,attack:'Final Resolve',damage:38,desc:'Elder Dragon of Regret fights with everything it has left.'}
    ]
  },
  {
    id:'astral_lord', chapterId:37, name:'Astral Lord', icon:'⭐',
    hp:140, ac:19, xp:700, gold:280,
    phaseList:[
      {name:'Opening',threshold:98,ac:18,attack:'Opening Strike',damage:14,desc:'Astral Lord tests the party with its opening stance.'},
      {name:'Escalation',threshold:56,ac:20,attack:'Escalating Pressure',damage:21,desc:'Astral Lord grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:21,ac:22,attack:'Final Resolve',damage:29,desc:'Astral Lord fights with everything it has left.'}
    ]
  },
  {
    id:'nexus_planarch', chapterId:38, name:'Nexus Planarch', icon:'🏺',
    hp:150, ac:18, xp:750, gold:300,
    phaseList:[
      {name:'Opening',threshold:105,ac:17,attack:'Opening Strike',damage:15,desc:'Nexus Planarch tests the party with its opening stance.'},
      {name:'Escalation',threshold:60,ac:19,attack:'Escalating Pressure',damage:22,desc:'Nexus Planarch grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:22,ac:21,attack:'Final Resolve',damage:32,desc:'Nexus Planarch fights with everything it has left.'}
    ]
  },
  {
    id:'temporal_fracture', chapterId:39, name:'Temporal Fracture', icon:'🔪',
    hp:170, ac:16, xp:850, gold:340,
    phaseList:[
      {name:'Opening',threshold:119,ac:15,attack:'Opening Strike',damage:17,desc:'Temporal Fracture tests the party with its opening stance.'},
      {name:'Escalation',threshold:68,ac:17,attack:'Escalating Pressure',damage:26,desc:'Temporal Fracture grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:26,ac:19,attack:'Final Resolve',damage:36,desc:'Temporal Fracture fights with everything it has left.'}
    ]
  },
  {
    id:'the_last_guard', chapterId:40, name:'The Last Guard', icon:'🛡️',
    hp:200, ac:20, xp:1000, gold:400,
    phaseList:[
      {name:'Opening',threshold:140,ac:19,attack:'Opening Strike',damage:20,desc:'The Last Guard tests the party with its opening stance.'},
      {name:'Escalation',threshold:80,ac:21,attack:'Escalating Pressure',damage:30,desc:'The Last Guard grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:30,ac:23,attack:'Final Resolve',damage:42,desc:'The Last Guard fights with everything it has left.'}
    ]
  },
  {
    id:'scavenger_king', chapterId:41, name:'Scavenger King', icon:'💰',
    hp:130, ac:16, xp:650, gold:260,
    phaseList:[
      {name:'Opening',threshold:91,ac:15,attack:'Opening Strike',damage:13,desc:'Scavenger King tests the party with its opening stance.'},
      {name:'Escalation',threshold:52,ac:17,attack:'Escalating Pressure',damage:20,desc:'Scavenger King grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:20,ac:19,attack:'Final Resolve',damage:27,desc:'Scavenger King fights with everything it has left.'}
    ]
  },
  {
    id:'debt_wraith', chapterId:42, name:'Debt Wraith', icon:'📜',
    hp:150, ac:17, xp:750, gold:300,
    phaseList:[
      {name:'Opening',threshold:105,ac:16,attack:'Opening Strike',damage:15,desc:'Debt Wraith tests the party with its opening stance.'},
      {name:'Escalation',threshold:60,ac:18,attack:'Escalating Pressure',damage:22,desc:'Debt Wraith grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:22,ac:20,attack:'Final Resolve',damage:32,desc:'Debt Wraith fights with everything it has left.'}
    ]
  },
  {
    id:'the_foreman', chapterId:43, name:'The Foreman', icon:'⏰',
    hp:160, ac:18, xp:800, gold:320,
    phaseList:[
      {name:'Opening',threshold:112,ac:17,attack:'Opening Strike',damage:16,desc:'The Foreman tests the party with its opening stance.'},
      {name:'Escalation',threshold:64,ac:19,attack:'Escalating Pressure',damage:24,desc:'The Foreman grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:24,ac:21,attack:'Final Resolve',damage:34,desc:'The Foreman fights with everything it has left.'}
    ]
  },
  {
    id:'widow_s_watch', chapterId:44, name:"Widow's Watch", icon:'💔',
    hp:140, ac:16, xp:700, gold:280,
    phaseList:[
      {name:'Opening',threshold:98,ac:15,attack:'Opening Strike',damage:14,desc:"Widow's Watch tests the party with its opening stance."},
      {name:'Escalation',threshold:56,ac:17,attack:'Escalating Pressure',damage:21,desc:"Widow's Watch grows more aggressive as the fight wears on."},
      {name:'Final Resolve',threshold:21,ac:19,attack:'Final Resolve',damage:29,desc:"Widow's Watch fights with everything it has left."}
    ]
  },
  {
    id:'vanished_guide', chapterId:45, name:'Vanished Guide', icon:'🗺️',
    hp:130, ac:17, xp:650, gold:260,
    phaseList:[
      {name:'Opening',threshold:91,ac:16,attack:'Opening Strike',damage:13,desc:'Vanished Guide tests the party with its opening stance.'},
      {name:'Escalation',threshold:52,ac:18,attack:'Escalating Pressure',damage:20,desc:'Vanished Guide grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:20,ac:20,attack:'Final Resolve',damage:27,desc:'Vanished Guide fights with everything it has left.'}
    ]
  },
  {
    id:'the_room', chapterId:46, name:'The Room', icon:'🚪',
    hp:150, ac:16, xp:750, gold:300,
    phaseList:[
      {name:'Opening',threshold:105,ac:15,attack:'Opening Strike',damage:15,desc:'The Room tests the party with its opening stance.'},
      {name:'Escalation',threshold:60,ac:17,attack:'Escalating Pressure',damage:22,desc:'The Room grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:22,ac:19,attack:'Final Resolve',damage:32,desc:'The Room fights with everything it has left.'}
    ]
  },
  {
    id:'rustbound', chapterId:47, name:'Rustbound', icon:'⚔️',
    hp:160, ac:20, xp:800, gold:320,
    phaseList:[
      {name:'Opening',threshold:112,ac:19,attack:'Opening Strike',damage:16,desc:'Rustbound tests the party with its opening stance.'},
      {name:'Escalation',threshold:64,ac:21,attack:'Escalating Pressure',damage:24,desc:'Rustbound grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:24,ac:23,attack:'Final Resolve',damage:34,desc:'Rustbound fights with everything it has left.'}
    ]
  },
  {
    id:'unbroken_storm', chapterId:48, name:'Unbroken Storm', icon:'⛈️',
    hp:170, ac:15, xp:850, gold:340,
    phaseList:[
      {name:'Opening',threshold:119,ac:14,attack:'Opening Strike',damage:17,desc:'Unbroken Storm tests the party with its opening stance.'},
      {name:'Escalation',threshold:68,ac:16,attack:'Escalating Pressure',damage:26,desc:'Unbroken Storm grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:26,ac:18,attack:'Final Resolve',damage:36,desc:'Unbroken Storm fights with everything it has left.'}
    ]
  },
  {
    id:'fading_familiar', chapterId:49, name:'Fading Familiar', icon:'🔥',
    hp:130, ac:16, xp:650, gold:260,
    phaseList:[
      {name:'Opening',threshold:91,ac:15,attack:'Opening Strike',damage:13,desc:'Fading Familiar tests the party with its opening stance.'},
      {name:'Escalation',threshold:52,ac:17,attack:'Escalating Pressure',damage:20,desc:'Fading Familiar grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:20,ac:19,attack:'Final Resolve',damage:27,desc:'Fading Familiar fights with everything it has left.'}
    ]
  },
  {
    id:'echo_of_aisyah', chapterId:50, name:'Echo of Aisyah', icon:'📊',
    hp:140, ac:17, xp:700, gold:280,
    phaseList:[
      {name:'Opening',threshold:98,ac:16,attack:'Opening Strike',damage:14,desc:'Echo of Aisyah tests the party with its opening stance.'},
      {name:'Escalation',threshold:56,ac:18,attack:'Escalating Pressure',damage:21,desc:'Echo of Aisyah grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:21,ac:20,attack:'Final Resolve',damage:29,desc:'Echo of Aisyah fights with everything it has left.'}
    ]
  },
  {
    id:'the_tired_version', chapterId:51, name:'The Tired Version', icon:'😔',
    hp:180, ac:16, xp:900, gold:360,
    phaseList:[
      {name:'Opening',threshold:126,ac:15,attack:'Opening Strike',damage:18,desc:'The Tired Version tests the party with its opening stance.'},
      {name:'Escalation',threshold:72,ac:17,attack:'Escalating Pressure',damage:27,desc:'The Tired Version grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:27,ac:19,attack:'Final Resolve',damage:38,desc:'The Tired Version fights with everything it has left.'}
    ]
  },
  {
    id:'the_splinter_court', chapterId:54, name:'The Splinter Court', icon:'⚔️',
    hp:320, ac:16, xp:1600, gold:640,
    phaseList:[
      {name:'Opening',threshold:224,ac:15,attack:'Opening Strike',damage:32,desc:'The Splinter Court tests the party with its opening stance.'},
      {name:'Escalation',threshold:128,ac:17,attack:'Escalating Pressure',damage:48,desc:'The Splinter Court grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:48,ac:19,attack:'Final Resolve',damage:67,desc:'The Splinter Court fights with everything it has left.'}
    ]
  },
  {
    id:'the_unmended', chapterId:56, name:'The Unmended', icon:'⚔️',
    hp:380, ac:14, xp:1900, gold:760,
    phaseList:[
      {name:'Opening',threshold:266,ac:13,attack:'Opening Strike',damage:38,desc:'The Unmended tests the party with its opening stance.'},
      {name:'Escalation',threshold:152,ac:15,attack:'Escalating Pressure',damage:57,desc:'The Unmended grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:57,ac:17,attack:'Final Resolve',damage:80,desc:'The Unmended fights with everything it has left.'}
    ]
  },
  {
    id:'the_relapse', chapterId:57, name:'The Relapse', icon:'⚔️',
    hp:410, ac:15, xp:2050, gold:820,
    phaseList:[
      {name:'Opening',threshold:287,ac:14,attack:'Opening Strike',damage:41,desc:'The Relapse tests the party with its opening stance.'},
      {name:'Escalation',threshold:164,ac:16,attack:'Escalating Pressure',damage:62,desc:'The Relapse grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:62,ac:18,attack:'Final Resolve',damage:86,desc:'The Relapse fights with everything it has left.'}
    ]
  },
  {
    id:'the_wayfinder', chapterId:66, name:'The Wayfinder', icon:'⚔️',
    hp:650, ac:15, xp:3250, gold:1300,
    phaseList:[
      {name:'Opening',threshold:455,ac:14,attack:'Opening Strike',damage:65,desc:'The Wayfinder tests the party with its opening stance.'},
      {name:'Escalation',threshold:260,ac:16,attack:'Escalating Pressure',damage:98,desc:'The Wayfinder grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:98,ac:18,attack:'Final Resolve',damage:136,desc:'The Wayfinder fights with everything it has left.'}
    ]
  },
  {
    id:'the_tidereaver', chapterId:67, name:'The Tidereaver', icon:'⚔️',
    hp:680, ac:16, xp:3400, gold:1360,
    phaseList:[
      {name:'Opening',threshold:476,ac:15,attack:'Opening Strike',damage:68,desc:'The Tidereaver tests the party with its opening stance.'},
      {name:'Escalation',threshold:272,ac:17,attack:'Escalating Pressure',damage:102,desc:'The Tidereaver grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:102,ac:19,attack:'Final Resolve',damage:143,desc:'The Tidereaver fights with everything it has left.'}
    ]
  },
  {
    id:'the_ledgerbound', chapterId:68, name:'The Ledgerbound', icon:'⚔️',
    hp:710, ac:17, xp:3550, gold:1420,
    phaseList:[
      {name:'Opening',threshold:497,ac:16,attack:'Opening Strike',damage:71,desc:'The Ledgerbound tests the party with its opening stance.'},
      {name:'Escalation',threshold:284,ac:18,attack:'Escalating Pressure',damage:106,desc:'The Ledgerbound grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:106,ac:20,attack:'Final Resolve',damage:149,desc:'The Ledgerbound fights with everything it has left.'}
    ]
  },
  {
    id:'the_undertow', chapterId:69, name:'The Undertow', icon:'⚔️',
    hp:740, ac:14, xp:3700, gold:1480,
    phaseList:[
      {name:'Opening',threshold:518,ac:13,attack:'Opening Strike',damage:74,desc:'The Undertow tests the party with its opening stance.'},
      {name:'Escalation',threshold:296,ac:15,attack:'Escalating Pressure',damage:111,desc:'The Undertow grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:111,ac:17,attack:'Final Resolve',damage:155,desc:'The Undertow fights with everything it has left.'}
    ]
  },
  {
    id:'the_horizon_keeper', chapterId:70, name:'The Horizon Keeper', icon:'⚔️',
    hp:770, ac:15, xp:3850, gold:1540,
    phaseList:[
      {name:'Opening',threshold:539,ac:14,attack:'Opening Strike',damage:77,desc:'The Horizon Keeper tests the party with its opening stance.'},
      {name:'Escalation',threshold:308,ac:16,attack:'Escalating Pressure',damage:116,desc:'The Horizon Keeper grows more aggressive as the fight wears on.'},
      {name:'Final Resolve',threshold:116,ac:18,attack:'Final Resolve',damage:162,desc:'The Horizon Keeper fights with everything it has left.'}
    ]
  }
];

function getUnmappedRoadState() {
  if (!gameState.unmappedRoad) {
    gameState.unmappedRoad = {
      currentBossId: null,
      nextSpawnAt: 0
    };
  }
  if (!Number.isFinite(Number(gameState.unmappedRoad.nextSpawnAt))) {
    gameState.unmappedRoad.nextSpawnAt = 0;
  }
  return gameState.unmappedRoad;
}

function getUnmappedRoadBoss(id) {
  return CODEX_UNMAPPED_ROAD_BOSS_POOL.find(b => b.id === id) || null;
}

function chooseUnmappedRoadBoss() {
  return CODEX_UNMAPPED_ROAD_BOSS_POOL[
    Math.floor(Math.random() * CODEX_UNMAPPED_ROAD_BOSS_POOL.length)
  ];
}

function ensureUnmappedRoadSpawn() {
  const state = getUnmappedRoadState();
  const now = Date.now();

  if (state.currentBossId) {
    const current = getUnmappedRoadBoss(state.currentBossId);
    if (current) return current;
    state.currentBossId = null;
  }

  if (now < Number(state.nextSpawnAt || 0)) return null;

  const boss = chooseUnmappedRoadBoss();
  state.currentBossId = boss.id;
  state.nextSpawnAt = 0;
  return boss;
}

function formatUnmappedRoadCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes + ':' + String(seconds).padStart(2, '0');
}

const CODEX_UNMAPPED_ROAD_REGULAR_POOL = [
  {
    id:'road_wisp', name:'Road Wisp', icon:'✨',
    level:20, hp:420, ac:18, xp:420, gold:90,
    damage:18, desc:'A wandering spark left behind by the repaired road.'
  },
  {
    id:'fracture_hound', name:'Fracture Hound', icon:'🐺',
    level:21, hp:560, ac:19, xp:560, gold:120,
    damage:22, desc:'A creature that follows the seams between paths.'
  },
  {
    id:'echo_guardian', name:'Echo Guardian', icon:'⚔️',
    level:22, hp:760, ac:20, xp:760, gold:160,
    damage:26, desc:'A stronger sentinel encountered deeper along the road.'
  },
  {
    id:'horizon_stalker', name:'Horizon Stalker', icon:'🐆',
    level:23, hp:920, ac:21, xp:920, gold:190,
    damage:30, desc:'Something that watches from just past where the map ends.'
  },
  {
    id:'unwritten_sentinel', name:'Unwritten Sentinel', icon:'📖',
    level:24, hp:1080, ac:22, xp:1080, gold:220,
    damage:34, desc:'A guardian assembled from chapters that have not been written yet.'
  },
  {
    id:'threshold_wraith', name:'Threshold Wraith', icon:'🌫️',
    level:25, hp:1260, ac:23, xp:1260, gold:260,
    damage:38, desc:'A shape that lingers exactly on the border between what is known and what is next.'
  }
];

function getUnmappedRoadRegular(id) {
  return CODEX_UNMAPPED_ROAD_REGULAR_POOL.find(e => e.id === id) || null;
}

function renderCodexTempleCard() {
  // Available from the same point the Unmapped Road opens up (Book 4 done,
  // or level 20+) rather than gated behind Book V's level-30 start — the
  // Temple's cure/resurrection utility is needed well before Book V,
  // especially since a party can wipe from Eliz running out of MP long
  // before hitting level 30.
  const templeUnlocked = gameState.completedChapters.includes(70) ||
    Boolean(gameState.book4Complete) ||
    Number(gameState.currentBook || 1) >= 4 ||
    Number(gameState.level || 1) >= 20;
  if (!templeUnlocked) return '';

  const materials = getMaterials();
  const afflictions = getAfflictions();
  const roster = (gameState.party || []).filter(p => p.active || p.joined);

  let html = '<div class="grind-zone-card">' +
    '<div class="grind-zone-title">🕯️ The Temple</div>' +
    '<div class="grind-zone-copy">Restored from the Cult of the Closed Eye\'s ruin. The Custodian keeps Purifying Incense on hand for anyone still carrying a locked page.</div>' +
    '<div class="grind-zone-note">Purifying Incense: ' + Number(materials.purifyingIncense || 0) + '</div>';

  if (!afflictions.length) {
    html += '<div class="grind-zone-copy">No one in the party is currently afflicted.</div>';
  } else {
    afflictions.forEach(a => {
      const def = CODEX_AFFLICTION_DEFS[a.afflictionId];
      const member = roster.find(p => p.id === a.memberId);
      if (!def || !member) return;
      const canCure = Number(materials.purifyingIncense || 0) >= 1;
      html += '<div class="grind-encounter">' +
        '<div>' +
          '<div class="grind-name">' + def.icon + ' ' + member.name + ' — ' + def.name + '</div>' +
          '<div class="grind-desc">' + def.desc + '</div>' +
        '</div>' +
        '<button class="grind-fight" type="button" ' +
          (canCure ? '' : 'disabled style="opacity:.4;cursor:not-allowed;"') +
          ' onclick="codexCureAfflictionFromTemple(\'' + a.memberId + '\',\'' + a.afflictionId + '\')">Cure (1 Incense)</button>' +
      '</div>';
    });
  }

  html += '</div>';

  // Resurrection — separate from battle's once-per-battle Resurrection
  // spell and from the affliction system. Fallen members are auto-healed
  // whenever a new battle starts, but that leaves anyone who fell in a
  // lost/abandoned fight stuck at 0 HP everywhere else in the app until
  // then. The Temple offers an immediate, gold-cost fix instead.
  const fallen = roster.filter(p => Number(p.currentHP) <= 0);
  const reviveCost = 75;
  html += '<div class="grind-zone-card">' +
    '<div class="grind-zone-title">✨ Resurrection</div>' +
    '<div class="grind-zone-copy">The Temple can call a fallen ally back — restored to full HP.</div>';
  if (!fallen.length) {
    html += '<div class="grind-zone-copy">Everyone in the party is standing.</div>';
  } else {
    fallen.forEach(member => {
      const canAfford = Number(gameState.gold || 0) >= reviveCost;
      html += '<div class="grind-encounter">' +
        '<div>' +
          '<div class="grind-name">💀 ' + member.name + '</div>' +
          '<div class="grind-desc">Fallen. Restore to full HP for ' + reviveCost + 'G.</div>' +
        '</div>' +
        '<button class="grind-fight" type="button" ' +
          (canAfford ? '' : 'disabled style="opacity:.4;cursor:not-allowed;"') +
          ' onclick="codexReviveFallenMember(\'' + member.id + '\')">Revive (' + reviveCost + 'G)</button>' +
      '</div>';
    });
  }
  html += '</div>';

  return html;
}

function codexReviveFallenMember(memberId) {
  const reviveCost = 75;
  if (Number(gameState.gold || 0) < reviveCost) {
    if (typeof showNotification === 'function') showNotification('Not enough gold.');
    return;
  }
  const member = (gameState.party || []).find(p => p.id === memberId);
  if (!member || Number(member.currentHP) > 0) return;
  gameState.gold -= reviveCost;
  member.currentHP = member.stats.hp;
  if (Number.isFinite(member.currentMP) === false || member.currentMP < 0) {
    member.currentMP = member.stats.mp;
  }
  saveGame();
  if (typeof showNotification === 'function') showNotification(member.name + ' has been revived.');
  renderExplore();
}

function codexCureAfflictionFromTemple(memberId, afflictionId) {
  if (codexCureAffliction(memberId, afflictionId, true)) {
    const member = (gameState.party || []).find(p => p.id === memberId);
    if (typeof showNotification === 'function') {
      showNotification((member ? member.name : 'They') + ' has been purified.');
    }
    renderExplore();
  }
}

function renderExplore() {
  const list = document.getElementById('grindEncounterList');
  if (!list) return;

  if (window._unmappedRoadRespawnTimer) {
    clearInterval(window._unmappedRoadRespawnTimer);
    window._unmappedRoadRespawnTimer = null;
  }

  const unlocked = gameState.completedChapters.includes(70) ||
    Boolean(gameState.book4Complete) ||
    Number(gameState.currentBook || 1) >= 4 ||
    Number(gameState.level || 1) >= 20;

  if (!unlocked) {
    list.innerHTML = '<div class="explore-locked">The Unmapped Road becomes available after the Book 4 journey.</div>';
    return;
  }

  const state = getUnmappedRoadState();
  const boss = ensureUnmappedRoadSpawn();

  let html =
    '<div class="grind-zone-card">' +
      '<div class="grind-zone-title">🌌 The Unmapped Road</div>' +
      '<div class="grind-zone-copy">High-level road creatures roam here between the delayed return of earlier bosses.</div>' +
      '<div class="grind-zone-note">Regular encounters are level 20–25. Boss encounters are separate, delayed, and grant XP + gold only. Every boss the party has faced across Books 3 and 4 can be drawn back through the road.</div>' +
    '</div>';

  html += '<div class="grind-zone-card">' +
    '<div class="grind-zone-title">⚔️ Regular Encounters</div>';

  CODEX_UNMAPPED_ROAD_REGULAR_POOL.forEach(e => {
    html +=
      '<div class="grind-encounter">' +
        '<div>' +
          '<div class="grind-name">' + e.icon + ' ' + e.name + ' <span style="opacity:.75">Lv ' + e.level + '</span></div>' +
          '<div class="grind-meta">HP ' + e.hp + ' · AC ' + e.ac + ' · XP ' + e.xp + ' · ' + e.gold + 'G</div>' +
          '<div class="grind-desc">' + e.desc + '</div>' +
        '</div>' +
        '<button class="grind-fight" type="button" onclick="window.codexStartRoadEncounter(this.dataset.roadEncounter)" data-road-encounter="' + e.id + '">Fight</button>' +
      '</div>';
  });
  html += '</div>';

  if (boss) {
    html +=
      '<div class="grind-zone-card">' +
        '<div class="grind-zone-title">👑 A Boss Has Appeared</div>' +
        '<div class="grind-zone-copy">The repaired road has drawn an earlier foe back into the world.</div>' +
        '<div class="grind-encounter">' +
          '<div>' +
            '<div class="grind-name">' + boss.icon + ' ' + boss.name + '</div>' +
            '<div class="grind-meta">HP ' + boss.hp + ' · AC ' + boss.ac + ' · XP ' + boss.xp + ' · ' + boss.gold + 'G</div>' +
            '<div class="grind-desc">Repeatable encounter. Victory grants XP and gold only — no boss equipment or drops.</div>' +
          '</div>' +
          '<button class="grind-fight" type="button" onclick="window.codexStartRoadEncounter(this.dataset.roadEncounter)" data-road-encounter="boss">Fight</button>' +
        '</div>' +
      '</div>';
  } else {
    const remaining = Math.max(0, Number(state.nextSpawnAt || 0) - Date.now());
    html +=
      '<div class="grind-zone-card">' +
        '<div class="grind-zone-title">🕰️ Earlier Bosses — Cooling Down</div>' +
        '<div class="grind-zone-copy">The last boss has been defeated. Regular monsters remain available while another earlier boss is drawn back through the road.</div>' +
        '<div class="grind-respawn">Next boss encounter in <strong id="unmappedRoadCountdown">' +
          formatUnmappedRoadCountdown(remaining) +
        '</strong></div>' +
        '<div class="grind-zone-note">Boss respawn is deliberately delayed and randomly selected.</div>' +
      '</div>';
  }

  html += renderCodexTempleCard();

  const book4Done = gameState.completedChapters.includes(70);
  const book5Ready = Number(gameState.level || 1) >= BOOK5_UNLOCK_LEVEL;
  const book5Unlocked = (gameState.unlockedChapters || []).includes(71);

  if (!book5Unlocked) {
    html += '<div class="grind-zone-card book5-teaser-card">' +
      '<div class="grind-zone-title">📖 Book V — The Open Doors</div>' +
      '<img src="assets/comics/book5/b5ch1_compress.png" alt="Book 5 preview" class="book5-teaser-img">';
    if (!book4Done) {
      html += '<div class="grind-zone-copy">Beyond the Unmapped Road, Book V is waiting — finish Book IV to take the first step toward it.</div>';
    } else if (!book5Ready) {
      html += '<div class="grind-zone-copy">Book V is written and ready. The road ahead calls for a party that has grown a little further first.</div>' +
        '<div class="grind-zone-note">Unlocks at level ' + BOOK5_UNLOCK_LEVEL + ' (currently level ' + Number(gameState.level || 1) + ').</div>';
    }
    html += '<div class="grind-zone-note">In the meantime, the Unmapped Road keeps every earlier battle alive.</div>' +
    '</div>';
  }

  list.innerHTML = html;

  if (!boss) {
    window._unmappedRoadRespawnTimer = setInterval(() => {
      const el = document.getElementById('unmappedRoadCountdown');
      if (!el) {
        clearInterval(window._unmappedRoadRespawnTimer);
        window._unmappedRoadRespawnTimer = null;
        return;
      }
      const left = Math.max(0, Number(state.nextSpawnAt || 0) - Date.now());
      el.textContent = formatUnmappedRoadCountdown(left);
      if (left <= 0) {
        clearInterval(window._unmappedRoadRespawnTimer);
        window._unmappedRoadRespawnTimer = null;
        renderExplore();
      }
    }, 1000);
  }
}



window.startGrindingBattle = window.startGrindingBattle = function startGrindingBattle(zoneId, encounterId) {
  if (zoneId !== 'unmappedRoad') return false;

  const regular = typeof getUnmappedRoadRegular === 'function'
    ? getUnmappedRoadRegular(encounterId)
    : null;
  const boss = encounterId === 'boss' && typeof ensureUnmappedRoadSpawn === 'function'
    ? ensureUnmappedRoadSpawn()
    : null;
  const enemy = boss || regular;

  if (!enemy) {
    if (typeof showNotification === 'function') showNotification('Encounter not startable.');
    return false;
  }

  const party = (typeof getActiveParty === 'function')
    ? getActiveParty().filter(p => Number(p.currentHP ?? p.stats?.hp ?? 1) > 0)
    : [];

  if (!party.length) {
    if (typeof showNotification === 'function') showNotification('No active party members available.');
    return false;
  }

  // Normalize the enemy to the structure expected by the existing battle UI.
  const maxHp = Number(enemy.hp || enemy.maxHP || 1);
  // Regular Unmapped Road encounters (CODEX_UNMAPPED_ROAD_REGULAR_POOL) don't
  // define a phaseList like the returning bosses do. Without a fallback here,
  // boss.phases ends up [] and both renderBattle() (phase.name) and
  // updateBossPhase() (phase.ac) crash on the very first render/turn.
  const enemyPhases = (Array.isArray(enemy.phaseList) && enemy.phaseList.length)
    ? enemy.phaseList
    : [{
        name: 'Standard',
        threshold: 0,
        ac: Number(enemy.ac || 10),
        attack: enemy.name + ' Strike',
        damage: Number(enemy.damage || 20),
        desc: enemy.desc || (enemy.name + ' attacks.')
      }];
  gameState.battleState = {
    active: true,
    grind: true,
    grindZoneId: 'unmappedRoad',
    grindEncounterId: boss ? boss.id : regular.id,
    grindIsBoss: Boolean(boss),
    chapterId: null,
    boss: {
      id: enemy.id,
      name: enemy.name,
      icon: enemy.icon || '👹',
      hp: maxHp,
      currentHP: maxHp,
      maxHP: maxHp,
      ac: Number(enemy.ac || 10),
      level: Number(enemy.level || 20),
      damage: Number(enemy.damage || 20),
      phaseList: enemyPhases,
      phases: enemyPhases,
      phaseIndex: 0
    },
    round: 1,
    turnIndex: -1,
    turnOrder: party.map(p => ({
      id:p.id,
      initiative:(typeof rollDie === 'function' ? rollDie(20) : 10) +
        (typeof getModifier === 'function' ? getModifier(Number(p.stats?.spd) || 10) : 0)
    })).sort((a,b) => b.initiative-a.initiative),
    log: [],
    narrative: enemy.name + ' appears on The Unmapped Road.',
    waitingForPlayer: false,
    winner: null
  };

  if (typeof addCombatLog === 'function')
    addCombatLog('=== ' + enemy.name + ' appears on The Unmapped Road! ===', 'info');

  gameState.battleInputLocked = false;

  if (typeof switchTab === 'function') switchTab('battle');
  if (typeof renderBattle === 'function') renderBattle();
  if (typeof nextTurn === 'function') nextTurn();

  return true;
}

function finishGrindingBattle() 
{
  const battle = gameState.battleState;
  if (!battle || !battle.grind) return;

  const boss = battle.grindIsBoss ? getUnmappedRoadBoss(battle.grindEncounterId) : null;
  const regular = !boss ? getUnmappedRoadRegular(battle.grindEncounterId) : null;
  const enemy = boss || regular;
  if (!enemy) return;

  addXP(enemy.xp);
  gameState.gold = Number(gameState.gold || 0) + Number(enemy.gold || 0);
  addCombatLog('Reward: +' + enemy.xp + ' XP · +' + enemy.gold + 'G', 'heal');

  if (boss) {
    const state = getUnmappedRoadState();
    state.currentBossId = null;
    state.nextSpawnAt = Date.now() + CODEX_UNMAPPED_ROAD_RESPAWN_MS;
    addCombatLog('The road falls quiet. Another earlier boss will return later.', 'info');
  }

  battle.active = false;
  battle.winner = 'party';
  battle.waitingForPlayer = false;
  gameState.battleInputLocked = false;

  saveGame();
  renderExplore();
}


const CODEX_BOOK4_ROADMAP = [
  {id:1,title:'The Door System Built on Purpose',type:'story / system',boss:''},
  {id:2,title:'The Tribunal of Every Echo',type:'combat',boss:'The Splinter Court'},
  {id:3,title:'The First Break',type:'repair / story',boss:''},
  {id:4,title:'The Slow Work',type:'combat / repair',boss:'The Unmended'},
  {id:5,title:'A Setback Is Not a Failure',type:'combat / recurring fracture',boss:'The Relapse'},
  {id:6,title:'The Question of After',type:'story / repair',boss:''},
  {id:7,title:'Everyone, Together',type:'trial / party challenge',boss:''},
  {id:8,title:'Daybreak',type:'story / world-spirit confirmation',boss:''},
  {id:9,title:'The Pace of Tomorrow',type:'story / transition',boss:''},
  {id:'bonus',title:'The Door We Leave Open',type:'bonus / relationship',boss:''},
  {id:10,title:'The Children Before Me',type:'story / memory',boss:''},
  {id:11,title:'The Things We Choose Not to Repeat',type:'story / memory',boss:''},
  {id:12,title:'The Things We Carry Home',type:'story / memory',boss:''},
  {id:13,title:'The Wayfinder',type:'exploration',boss:''},
  {id:14,title:'The Borrowed Coast',type:'combat',boss:'The Tidereaver'},
  {id:15,title:'The Salt Debt',type:'combat',boss:'The Ledgerbound'},
  {id:16,title:'The Undertow',type:'combat',boss:'The Undertow'},
  {id:17,title:'The Horizon Keeper',type:'combat / act ending',boss:'The Horizon Keeper'}
];

function renderBook4Roadmap(){
  const el=document.getElementById('book4RoadmapList');
  if(!el)return;
  el.innerHTML=CODEX_BOOK4_ROADMAP.map((c,i)=>{
    const label=c.id==='bonus'?'BONUS':('CH. '+c.id);
    const boss=c.boss?'<span class="book4-boss">⚔ '+c.boss+'</span>':'';
    return '<div class="book4-row">'+
      '<div class="book4-ch">'+label+'</div>'+
      '<div class="book4-title">'+c.title+'<span class="book4-type">'+c.type+'</span>'+boss+'</div>'+
      '</div>';
  }).join('');
}
