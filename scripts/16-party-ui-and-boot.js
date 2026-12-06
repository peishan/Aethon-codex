function renderParty() {
  const grid = document.getElementById('partyGrid');
  const activeList = document.getElementById('partyActiveList');

  activeList.innerHTML = '';
  gameState.party.filter(p => p.active).forEach(p => {
    const div = document.createElement('div');
    div.className = 'party-active-member';
    div.innerHTML =
      '<span class="member-icon">' + p.icon + '</span>' +
      '<span class="member-name">' + p.name + '</span>' +
      '<span class="member-role">' + p.role + '</span>';
    activeList.appendChild(div);
  });

  grid.innerHTML = '';

  gameState.party.forEach(member => {
    const card = document.createElement('div');
    card.className =
      'party-card ' +
      (member.joined ? 'joined' : '') +
      ' ' + (!member.active ? 'benched' : '');

    const hpPercent = (member.currentHP / member.stats.maxHP) * 100;
    const mpPercent = (member.currentMP / member.stats.maxMP) * 100;

    let html = '';
    const partyArt = getPartyArt(member);
    html += '<div class="party-avatar">' +
      safeImage(partyArt, member.name + ' portrait', 'party-portrait', member.icon) +
      '</div>';
    html += '<div class="party-name">' + member.name + '</div>';
    html += '<div class="party-role">' + member.role + '</div>';
    html += '<div class="party-desc">' + member.desc + '</div>';
    html += '<div class="party-stats">';
    html += '<div class="party-stat"><div class="party-stat-val">' + member.stats.atk + '</div><div class="party-stat-label">ATK</div></div>';
    html += '<div class="party-stat"><div class="party-stat-val">' + member.stats.def + '</div><div class="party-stat-label">DEF</div></div>';
    html += '<div class="party-stat"><div class="party-stat-val">' + member.stats.mag + '</div><div class="party-stat-label">MAG</div></div>';
    html += '<div class="party-stat"><div class="party-stat-val">' + member.stats.spd + '</div><div class="party-stat-label">SPD</div></div>';
    html += '</div>';
    html += '<div class="party-hp-bar"><div class="party-hp-fill" style="width:' + hpPercent + '%"></div></div>';
    html += '<div class="party-mp-bar"><div class="party-mp-fill" style="width:' + mpPercent + '%"></div></div>';
    html += '<div class="party-skills">';
    member.skills.forEach(skill => html += '<span class="skill-tag">' + skill + '</span>');
    html += '</div>';

    if (member.joined) {
      html += '<div class="party-core-status">' +
        (isFamiliar(member) ? '🐾 Familiar — No Party Slot' : (member.active ? '⚔️ In the Field' : '🏰 At the Stronghold')) +
        '</div>';
      if (codexCanBenchMember(member.id)) {
        html += '<button class="btn-party bench" onclick="codexBenchMember(\'' + member.id + '\')">Bench (send to Stronghold)</button>';
      } else if (member.joined && !member.active && !FAMILIAR_IDS.has(member.id) && member.id !== 'san') {
        const atCap = codexActiveRosterCount() >= MAX_ACTIVE_PARTY_SIZE;
        html += '<button class="btn-party activate" ' + (atCap ? 'disabled style="opacity:.5;cursor:not-allowed;"' : '') +
          ' onclick="codexActivateMember(\'' + member.id + '\')">Activate' + (atCap ? ' (roster full)' : '') + '</button>';
      }
    } else if (QUEST_ALLY_IDS.has(member.id)) {
      html += '<div class="party-core-status">🔒 Not yet recruited</div>';
    } else {
      html += '<button class="btn-party join" onclick="recruitMember(\'' +
        member.id + '\')">Recruit</button>';
    }

    card.innerHTML = html;
    grid.appendChild(card);
  });

  // Stronghold summary — replaces the old permanently-disabled notice.
  const noticeId = 'partyBenchNotice';
  let notice = document.getElementById(noticeId);
  const activeCount = codexActiveRosterCount();
  const benched = gameState.party.filter(p => p.joined && !p.active && !FAMILIAR_IDS.has(p.id));
  const showStronghold = benched.length > 0 || activeCount >= MAX_ACTIVE_PARTY_SIZE;
  if (showStronghold) {
    if (!notice) {
      notice = document.createElement('div');
      notice.id = noticeId;
      notice.className = 'party-bench-notice';
      grid.parentNode.insertBefore(notice, grid);
    }
    notice.innerHTML = '🏰 <strong>The Stronghold</strong> — Active roster: ' + activeCount + '/' + MAX_ACTIVE_PARTY_SIZE +
      (benched.length ? '. Waiting: ' + benched.map(p => p.name).join(', ') + '.' : '.');
  } else if (notice) {
    notice.remove();
  }
}

function togglePartyMember(id) {
  const member = gameState.party.find(p => p.id === id);
  if (!member) return;
  if (member.active) {
    codexBenchMember(id);
  } else {
    codexActivateMember(id);
  }
}

function recruitMember(memberId) {
  const member = getPartyMember(memberId);
  if (!member) return;
  // Quest allies (Aldric, Wren) only ever join through their actual
  // recruitment chapter (codexRecruitQuestAlly) — this manual path used to
  // let a player recruit them straight from the Party screen before their
  // story chapter even fired.
  if (QUEST_ALLY_IDS.has(memberId)) return;
  member.joined = true;
  member.active = true;
  renderParty();
  saveGame();
}

function updateUI() {
  const currentBookChapters = GAME_DATA.chapters.filter(c => c.book === gameState.currentBook);
  const totalChapters = GAME_DATA.chapters.length;
  const completedCount = gameState.completedChapters.length;
  const progressPercent = Math.round((completedCount / totalChapters) * 100);

  document.getElementById('playerXP').textContent = gameState.xp;
  document.getElementById('playerLevel').textContent = gameState.level;
  document.getElementById('questCount').textContent = completedCount + '/' + totalChapters;

  const nextLevelXP = codexXPThreshold(gameState.level + 1);
  const prevLevelXP = codexXPThreshold(gameState.level);
  const xpProgress = nextLevelXP > prevLevelXP
    ? ((gameState.xp - prevLevelXP) / (nextLevelXP - prevLevelXP)) * 100
    : 0;
  document.getElementById('xpBar').style.width = Math.max(0, Math.min(xpProgress, 100)) + '%';

  const ring = document.getElementById('progressRing');
  const circumference = 2 * Math.PI * 45;
  const offset = circumference - (progressPercent / 100) * circumference;
  ring.style.strokeDashoffset = offset;
  document.getElementById('progressText').textContent = progressPercent + '%';
  document.getElementById('progressLabel').textContent = completedCount + ' of ' + totalChapters + ' Chapters';
  document.getElementById('currentBookDisplay').textContent = 'Book ' + gameState.currentBook;

  // Active quests
  const activeQuestsContainer = document.getElementById('activeQuests');
  activeQuestsContainer.innerHTML = '';
  if (gameState.activeQuests.length === 0) {
    activeQuestsContainer.innerHTML = '<p style="color:var(--parchment-dark);font-style:italic;">No active quests. Select a chapter to begin.</p>';
  } else {
    gameState.activeQuests.forEach(questId => {
      const chapter = GAME_DATA.chapters.find(c => c.id === questId);
      if (!chapter || !chapter.quest) return;
      const card = document.createElement('div');
      card.className = 'quest-card';
      let html = '';
      html += '<div class="quest-chapter">Chapter ' + chapter.id + '</div>';
      html += '<div class="quest-title">' + chapter.quest.title + '</div>';
      html += '<div class="quest-desc">' + chapter.quest.desc + '</div>';
      html += '<div class="quest-rewards">';
      getNormalizedQuestRewards(chapter.quest).forEach(reward => {
        const cls = reward.type === 'xp' ? 'xp' : (reward.type === 'item' ? 'item' : '');
        html += '<span class="reward-tag ' + cls + '">' + reward.label + '</span>';
      });
      html += '</div>';
      if (!gameState.readJournal.includes(chapter.id)) {
        html += '<div class="quest-lock-note">You must read this chapter\'s journal entry before you can ' + (chapter.quest.hasBattle ? 'start the battle' : 'complete the quest') + '.</div>';
        html += '<button class="btn-quest complete" onclick="goReadJournal(' + chapter.id + ')">📖 Read Journal to Unlock</button>';
      } else if (chapter.quest.hasBattle) {
        html += '<button class="btn-quest battle" onclick="initBattle(' + chapter.id + ')">⚔️ Start Battle</button>';
      } else {
        html += '<button class="btn-quest complete" onclick="completeQuest(' + chapter.id + ')">✓ Complete Quest</button>';
      }
      card.innerHTML = html;
      activeQuestsContainer.appendChild(card);
    });
  }

  // Chapter list
  const chapterList = document.getElementById('chapterList');
  chapterList.innerHTML = '';
  currentBookChapters.forEach(chapter => {
    const status = getChapterStatus(chapter.id);
    const item = document.createElement('div');
    item.className = 'chapter-item ' + status + (gameState.activeQuests.includes(chapter.id) ? ' active' : '');
    item.innerHTML = '<span class="chapter-num">Ch. ' + chapter.id + '</span><span class="chapter-name">' + chapter.title + '</span><span class="chapter-status">' + (status === 'completed' ? '✓' : status === 'locked' ? '🔒' : '○') + '</span>';
    if (status !== 'locked') {
      item.onclick = () => openQuestModal(chapter.id);
    }
    chapterList.appendChild(item);
  });
  migrateBook4Integration();
  migrateBook5Integration();
}

function initParticles() {
  const container = document.getElementById('particles');
  for (let i = 0; i < 30; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDuration = (Math.random() * 10 + 10) + 's';
    particle.style.animationDelay = (Math.random() * 10) + 's';
    particle.style.width = (Math.random() * 3 + 1) + 'px';
    particle.style.height = particle.style.width;
    container.appendChild(particle);
  }
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
  initParticles();
  if (hasSavedGame()) {
    document.getElementById('continueRow').style.display = 'block';
  }
});

// Close modal on overlay click
document.getElementById('questModal').addEventListener('click', (e) => {
  if (e.target.id === 'questModal') closeQuestModal();
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeQuestModal();
});
