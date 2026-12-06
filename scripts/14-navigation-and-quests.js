function switchTab(tab) {
  gameState.currentTab = tab;
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  const nav = document.querySelector('.nav-tab[data-tab="' + tab + '"]');
  if (nav) nav.classList.add('active');

  const containers = document.querySelectorAll(
    '.dashboard-container, .journal-container, .party-container, .equipment-container, ' +
    '.inventory-container, .loot-container, .trader-container, .explore-container, .battle-container'
  );
  containers.forEach(c => c.classList.remove('active'));

  const content = document.getElementById(tab + 'Tab');
  if (content) content.classList.add('active');

  if (tab === 'journal') { renderJournal(); renderBook4Roadmap(); }
  if (tab === 'party') renderParty();
  if (tab === 'equipment') renderEquipmentFoundation();
  if (tab === 'inventory') renderCodexInventory();
  if (tab === 'loot') renderLootFoundation();
  if (tab === 'trader') renderTrader();
  if (tab === 'battle') renderBattle();
  if (tab === 'explore') renderExplore();
}


function getChapterStatus(chapterId) {
  if (gameState.completedChapters.includes(chapterId)) return 'completed';
  if (gameState.unlockedChapters.includes(chapterId)) return 'unlocked';
  return 'locked';
}

function unlockNextChapter(chapterId) {
  const nextId = chapterId + 1;
  // Book V's opening chapter (71) has its own level-gated unlock via
  // migrateBook5Integration() — don't let the generic "finish N, open N+1"
  // rule bypass that gate the moment chapter 70 is completed.
  if (nextId === 71) return;
  const nextChapter = GAME_DATA.chapters.find(c => c.id === nextId);
  if (nextChapter && !gameState.unlockedChapters.includes(nextId)) {
    gameState.unlockedChapters.push(nextId);
  }
}

function migrateBook4Integration() {
  if (!Array.isArray(gameState.completedChapters)) gameState.completedChapters=[];
  if (!Array.isArray(gameState.unlockedChapters)) gameState.unlockedChapters=[1];
  if (gameState.completedChapters.includes(52) && !gameState.unlockedChapters.includes(53)) {
    gameState.unlockedChapters.push(53);
  }
  if (gameState.completedChapters.includes(52) && Number(gameState.currentBook) < 4) {
    gameState.currentBook = 4;
    gameState.selectedBook = 4;
  }
}

function migrateBook5Integration() {
  if (!Array.isArray(gameState.completedChapters)) return;
  if (!Array.isArray(gameState.unlockedChapters)) gameState.unlockedChapters=[1];
  const book4Done = gameState.completedChapters.includes(70);
  const levelReady = Number(gameState.level || 1) >= BOOK5_UNLOCK_LEVEL;
  if (book4Done && levelReady && !gameState.unlockedChapters.includes(71)) {
    gameState.unlockedChapters.push(71);
  }
}



function codexXPThreshold(level) {
  const table = GAME_DATA.xpPerLevel || [];
  if (level < table.length && Number.isFinite(Number(table[level]))) return Number(table[level]);
  // The existing table reaches level 19. Beyond that, Codex deliberately
  // slows progression with a rising threshold rather than stopping the bar.
  const base = Number(table[table.length - 1] || 19000);
  let xp = base;
  for (let lv = table.length; lv <= level; lv++) {
    xp += Math.round(900 + lv * 180);
  }
  return xp;
}

function addXP(amount) {
  const gain = Math.max(0, Number(amount) || 0);
  if (!gain) return;

  gameState.xp += gain;
  showXP(gain);

  let leveled = 0;
  while (gameState.xp >= codexXPThreshold(gameState.level + 1)) {
    gameState.level++;
    leveled++;
  }

  if (leveled) {
    showNotification('Level Up! You are now level ' + gameState.level);
  }
  updateUI();
  saveGame();
}


function showNotification(message) {
  const container = document.getElementById('xpNotification');
  const popup = document.createElement('div');
  popup.className = 'xp-popup';
  popup.style.color = 'var(--blue-glow)';
  popup.textContent = message;
  container.appendChild(popup);
  setTimeout(() => popup.remove(), 3000);
}

function acceptQuest(chapterId, reopenModal = false) {
  if (!gameState.activeQuests.includes(chapterId)) {
    gameState.activeQuests.push(chapterId);
    updateUI();
    saveGame();
  }
  closeQuestModal();
  if (reopenModal) {
    // Let the dashboard/modal DOM finish updating before reopening.
    requestAnimationFrame(() => openQuestModal(chapterId));
  }
}


function getNormalizedQuestRewards(quest) {
  if (!quest) return [];

  const rewards = [];

  // Older Book 1/2 quests store XP and gold directly on quest,
  // while their item rewards use { name, icon, desc }.
  if (typeof quest.xp === 'number') {
    rewards.push({ type: 'xp', value: quest.xp, label: '+' + quest.xp + ' XP' });
  }
  if (typeof quest.gold === 'number') {
    rewards.push({ type: 'gold', value: quest.gold, label: '+' + quest.gold + ' Gold' });
  }

  (quest.rewards || []).forEach(reward => {
    if (!reward) return;

    if (reward.type === 'xp') {
      // Newer Book 3 format.
      if (typeof quest.xp !== 'number') {
        rewards.push({
          type: 'xp',
          value: Number(reward.value) || 0,
          label: reward.label || ('+' + (Number(reward.value) || 0) + ' XP')
        });
      }
      return;
    }

    if (reward.type === 'gold') {
      if (typeof quest.gold !== 'number') {
        rewards.push({
          type: 'gold',
          value: Number(reward.value) || 0,
          label: reward.label || ('+' + (Number(reward.value) || 0) + ' Gold')
        });
      }
      return;
    }

    // Old Book 1/2 item format: { name, icon, desc }
    // New format: { type:'item', label }
    const label = reward.label || reward.name || 'Item';
    rewards.push({
      type: 'item',
      label: (reward.icon ? reward.icon + ' ' : '') + label,
      name: reward.name || label,
      icon: reward.icon || '',
      desc: reward.desc || ''
    });
  });

  return rewards;
}

function completeQuest(chapterId) {

  if (!gameState.readJournal.includes(chapterId)) {
    closeQuestModal();
    showNotification("Read this chapter's journal entry first");
    goReadJournal(chapterId);
    return;
  }
  if (!gameState.completedQuests.includes(chapterId)) {
    gameState.completedQuests.push(chapterId);
    gameState.completedChapters.push(chapterId);
    gameState.activeQuests = gameState.activeQuests.filter(id => id !== chapterId);

    const chapter = GAME_DATA.chapters.find(c => c.id === chapterId);
    if (chapter && chapter.quest) {
      const rewards = getNormalizedQuestRewards(chapter.quest);
      rewards.forEach(reward => {
        if (reward.type === 'xp') {
          addXP(reward.value);
        } else if (reward.type === 'gold') {
          gameState.gold = (gameState.gold || 0) + reward.value;
        } else if (reward.type === 'item') {
          if (!gameState.inventory) gameState.inventory = [];
          gameState.inventory.push(reward);
        } else if (reward.type === 'loot') {
          const acquired = codexAcquireLoot(reward.lootType || 'chest', reward.itemId);
          if (acquired) {
            showNotification('Loot acquired: ' + acquired.name);
          }
        }
      });
    }

    unlockNextChapter(chapterId);

    // Show book transition
    if (chapterId === 11) {
      document.getElementById('book2Transition').classList.add('active');
    } else if (chapterId === 29) {
      document.getElementById('book3Transition').classList.add('active');
    } else if (chapterId === 52) {
      gameState.currentBook = 4;
      gameState.selectedBook = 4;
      showNotification('Book IV — The Open Doors is now available.');
    } else if (chapterId === 70) {
      gameState.book4Complete = true;
      document.getElementById('book4Transition').classList.add('active');
    } else if (chapterId === 71) {
      gameState.currentBook = 5;
      gameState.selectedBook = 5;
      showNotification('Book V — The Open Doors is now available.');
    }

    // Quest-ally recruitment tied to specific chapter completions.
    if (chapter && chapter.quest && chapter.quest.recruits) {
      codexRecruitQuestAlly(chapter.quest.recruits);
    }

    updateUI();
    saveGame();
  }
  closeQuestModal();
}

function openQuestModal(chapterId) {
  const chapter = GAME_DATA.chapters.find(c => c.id === chapterId);
  if (!chapter) return;

  const isCompleted = gameState.completedQuests.includes(chapterId);
  let isActive = gameState.activeQuests.includes(chapterId);
  const hasBattle = chapterHasInteractiveBattle(chapter);

  // Unlocked quests become active when opened. This preserves the
  // existing quest state model while removing the unnecessary
  // two-click Accept -> reopen -> Read Journal flow.
  if (!isCompleted && !isActive && chapter.quest) {
    gameState.activeQuests.push(chapterId);
    isActive = true;
    saveGame();
  }

  const hasReadJournal = gameState.readJournal.includes(chapterId);

  document.getElementById('modalChapter').textContent = 'Book ' + chapter.book + ' - Chapter ' + chapter.id;
  document.getElementById('modalTitle').textContent = chapter.quest ? chapter.quest.title : chapter.title;
  document.getElementById('modalDesc').textContent = chapter.quest ? chapter.quest.desc : chapter.narrative.substring(0, 200) + '...';
  document.getElementById('modalOutcomeText').textContent = chapter.quest ? chapter.quest.outcome : '';

  const rewardsContainer = document.getElementById('modalRewards');
  rewardsContainer.innerHTML = '';
  if (chapter.quest) {
    getNormalizedQuestRewards(chapter.quest).forEach(reward => {
      const tag = document.createElement('span');
      tag.className = 'reward-tag ' + (
        reward.type === 'xp' ? 'xp' :
        reward.type === 'item' ? 'item' : ''
      );
      tag.textContent = reward.label;
      rewardsContainer.appendChild(tag);
    });
  }

  const actionsContainer = document.getElementById('modalActions');
  actionsContainer.innerHTML = '';

  if (isCompleted) {
    const btn = document.createElement('button');
    btn.className = 'btn-quest';
    btn.textContent = 'Completed';
    btn.disabled = true;
    actionsContainer.appendChild(btn);
  } else if (hasBattle) {
    if (!isActive) {
      const acceptBtn = document.createElement('button');
      acceptBtn.className = 'btn-quest accept';
      acceptBtn.textContent = 'Accept Quest';
      acceptBtn.onclick = () => acceptQuest(chapterId);
      actionsContainer.appendChild(acceptBtn);
    } else if (!hasReadJournal) {
      const readBtn = document.createElement('button');
      readBtn.className = 'btn-quest complete';
      readBtn.textContent = '📖 Read Journal to Unlock';
      readBtn.onclick = () => goReadJournal(chapterId);
      actionsContainer.appendChild(readBtn);
      const note = document.createElement('div');
      note.className = 'quest-lock-note';
      note.textContent = "You must read this chapter's journal entry before you can start the battle.";
      actionsContainer.appendChild(note);
    } else {
      const battleBtn = document.createElement('button');
      battleBtn.className = 'btn-quest battle';
      battleBtn.textContent = '⚔️ Start Battle';
      battleBtn.onclick = () => startBattleFromQuest(chapterId);
      actionsContainer.appendChild(battleBtn);
    }
  } else {
    if (!isActive) {
      const acceptBtn = document.createElement('button');
      acceptBtn.className = 'btn-quest accept';
      acceptBtn.textContent = 'Accept Quest';
      acceptBtn.onclick = () => acceptQuest(chapterId);
      actionsContainer.appendChild(acceptBtn);
    } else if (!hasReadJournal) {
      const readBtn = document.createElement('button');
      readBtn.className = 'btn-quest complete';
      readBtn.textContent = '📖 Read Journal to Unlock';
      readBtn.onclick = () => goReadJournal(chapterId);
      actionsContainer.appendChild(readBtn);
      const note = document.createElement('div');
      note.className = 'quest-lock-note';
      note.textContent = "You must read this chapter's journal entry before you can complete the quest.";
      actionsContainer.appendChild(note);
    } else {
      const completeBtn = document.createElement('button');
      completeBtn.className = 'btn-quest complete';
      completeBtn.textContent = '✓ Complete Quest';
      completeBtn.onclick = () => completeQuest(chapterId);
      actionsContainer.appendChild(completeBtn);
    }
  }

  document.getElementById('questModal').classList.add('active');
}

function closeQuestModal() {
  document.getElementById('questModal').classList.remove('active');
}

function openJournalEntry(chapterId) {
  gameState.journalChapter = chapterId;
  if (!gameState.readJournal.includes(chapterId)) {
    gameState.readJournal.push(chapterId);
  }
  renderJournal();
  updateUI();
  saveGame();
}

function goReadJournal(chapterId) {
  // Close the quest modal first. Keeping the overlay open was causing
  // the "read journal" action to feel stuck and required pressing X.
  closeQuestModal();

  // Render the journal after the tab switch so the old modal cannot
  // visually block the journal and the transition feels immediate.
  requestAnimationFrame(() => {
    switchTab('journal');
    openJournalEntry(chapterId);
  });
}


function renderJournal() {
  const sidebar = document.getElementById('journalSidebar');
  const view = document.getElementById('journalView');

  sidebar.innerHTML = '';
  GAME_DATA.chapters.forEach(chapter => {
    const status = getChapterStatus(chapter.id);
    const btn = document.createElement('button');
    btn.className = 'journal-entry-btn ' + (status === 'locked' ? 'locked' : '') + (gameState.journalChapter === chapter.id ? ' active' : '');
    btn.textContent = 'Ch. ' + chapter.id + ': ' + chapter.title;
    if (status !== 'locked') {
      btn.onclick = () => openJournalEntry(chapter.id);
    }
    sidebar.appendChild(btn);
  });

  if (!gameState.journalChapter) {
    view.innerHTML = '<p style="text-align:center;color:var(--parchment-dark);padding:40px;">Select a chapter from the sidebar to read its journal entry.</p>';
    return;
  }

  const chapter = GAME_DATA.chapters.find(c => c.id === gameState.journalChapter);
  if (!chapter) return;

  const status = getChapterStatus(chapter.id);
  let html = '';

  if (status === 'locked') {
    html += '<div class="quest-lock-note">Complete the previous chapter to unlock this journal entry.</div>';
  } else {
html += '<a href="' + chapter.image + '" target="_blank" class="journal-chapter-img-link"><img src="' + chapter.image + '" alt="' + chapter.title + '" class="journal-chapter-img" loading="lazy"></a>';
    html += '<div class="journal-img-hint">Click image to view full size</div>';
  }

  html += '<h2 class="journal-chapter-title">' + chapter.title + '</h2>';
  html += '<div class="journal-chapter-quote">"' + chapter.quote + '"</div>';

  if (status !== 'locked') {
    html += '<div class="journal-narrative">' + chapter.narrative + '</div>';
    html += '<div class="journal-codex"><div class="journal-codex-title">Codex Note</div><div class="journal-codex-text">' + chapter.codexNote + '</div></div>';
    html += '<div class="journal-hints"><div class="journal-hints-title">System Hints</div><ul class="journal-hints-list">';
    chapter.systemHints.forEach(hint => html += '<li>' + hint + '</li>');
    html += '</ul></div>';
  }

  html += '<button class="btn-quest journal-back-btn" id="journalBackBtn" onclick="switchTab(\'dashboard\')">Back to Dashboard</button>';
  view.innerHTML = html;

  if (status !== 'locked') {
    // Jump to the bottom of the entry so the reader lands on the
    // "Back to Dashboard" button after scrolling through the chapter.
    requestAnimationFrame(() => {
      const backBtn = document.getElementById('journalBackBtn');
      if (backBtn) backBtn.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  }
}



