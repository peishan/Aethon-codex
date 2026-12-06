/* SAVE_SYSTEM_V148 */
const RECOVERY_SAVE_KEY_V148 = 'aethonCodexSaveRecoveryV148';
const SAVE_SLOT_KEY_V148 = 'aethonCodexSaveSlotV148';

function readSaveRecordV148(key) {
  try {
    const raw=localStorage.getItem(key);
    if(!raw) return null;
    const data=JSON.parse(raw);
    return (data && data.gameState && typeof data.gameState==='object') ? data : null;
  } catch(e) { return null; }
}
function writeSaveRecordV148(key,data) {
  const raw=JSON.stringify(data);
  localStorage.setItem(key,raw);
  return localStorage.getItem(key)===raw;
}
function currentSaveRecordV148() { return readSaveRecordV148(SAVE_KEY); }
function saveGameV148() {
  try {
    const old=currentSaveRecordV148();
    if(old) writeSaveRecordV148(RECOVERY_SAVE_KEY_V148,old);
    const payload=getSavePayload();
    if(!writeSaveRecordV148(SAVE_KEY,payload)) throw new Error('Primary save verification failed');
    // Keep a second independent browser slot as a rolling recovery copy.
    writeSaveRecordV148(SAVE_SLOT_KEY_V148,payload);
    return true;
  } catch(e) {
    console.warn('Save failed:',e);
    return false;
  }
}
function applyRecordV148(data) {
  if(!data || !data.gameState) return false;
  return !!applySaveData(data);
}
function loadLocalSaveV148() {
  const data=currentSaveRecordV148();
  if(!data) {
    alert('No saved journey is available in this browser.');
    return false;
  }
  if(!applyRecordV148(data)) {
    alert('The saved journey could not be loaded. Your save was not changed.');
    return false;
  }
  beginGame();
  showNotification('Saved journey loaded');
  return true;
}
function loadRecoverySaveV148() {
  const data=readSaveRecordV148(RECOVERY_SAVE_KEY_V148) || readSaveRecordV148(SAVE_SLOT_KEY_V148);
  if(!data) { alert('No recovery save is available.'); return false; }
  if(!applyRecordV148(data)) { alert('The recovery save could not be loaded.'); return false; }
  // Restore it to primary only after successful validation/application.
  writeSaveRecordV148(SAVE_KEY,data);
  beginGame();
  showNotification('Recovery save loaded');
  return true;
}
function continueSavedGameV148() { return loadLocalSaveV148(); }
function startNewGameV148() {
  const existing=currentSaveRecordV148();
  if(existing) {
    const ok=confirm('Start a new game? Your current saved journey will be kept as a recovery save.');
    if(!ok) return false;
    writeSaveRecordV148(RECOVERY_SAVE_KEY_V148,existing);
  }
  // Never delete the existing primary save here. The old save remains recoverable
  // until a new game is explicitly saved.
  gameState = createInitialGameState();
  beginGame();
  showNotification('New game started — your previous save is kept as recovery');
  return true;
}
function saveAndVerifyV148() {
  if(!saveGameV148()) { alert('Save failed. Your previous save was not intentionally removed.'); return false; }
  const s=gameState||{};
  alert('Save verified — Level '+(s.level??1)+' · '+(Array.isArray(s.activeQuests)?s.activeQuests.length:0)+' active quests');
  return true;
}
function exportSaveV148() {
  const payload=getSavePayload();
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob); const a=document.createElement('a');
  a.href=url; a.download='aethon-codex-save-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  showNotification('Backup downloaded');
}
function importSaveV148(event) {
  const file=event.target.files&&event.target.files[0]; if(!file) return;
  const reader=new FileReader();
  reader.onload=()=>{
    try {
      const data=JSON.parse(reader.result);
      if(!data || !data.gameState) throw new Error('Not an Aethon Codex save');
      const old=currentSaveRecordV148(); if(old) writeSaveRecordV148(RECOVERY_SAVE_KEY_V148,old);
      if(!applyRecordV148(data)) throw new Error('Save data could not be applied');
      if(!writeSaveRecordV148(SAVE_KEY,data)) throw new Error('Save verification failed');
      writeSaveRecordV148(SAVE_SLOT_KEY_V148,data);
      beginGame(); showNotification('Backup imported successfully');
    } catch(e) { alert('That backup could not be imported. Your existing save was not changed.'); console.warn(e); }
    event.target.value='';
  };
  reader.readAsText(file);
}
function saveStatusV148() {
  const d=currentSaveRecordV148();
  if(!d) return {exists:false,valid:false};
  const s=d.gameState;
  return {exists:true,valid:true,version:d.version??null,level:s.level??null,book:s.currentBook??null,
    activeQuests:Array.isArray(s.activeQuests)?s.activeQuests.length:0,
    completedQuests:Array.isArray(s.completedQuests)?s.completedQuests.length:0};
}
/* SAVE_RECOVERY_V147 */
const RECOVERY_SAVE_KEY_V147 = 'aethonCodexSaveRecovery';

function isValidCodexSaveV147(data) {
  return !!(data && data.gameState && typeof data.gameState === 'object');
}

function backupCurrentSaveV147() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!isValidCodexSaveV147(parsed)) return false;
    localStorage.setItem(RECOVERY_SAVE_KEY_V147, raw);
    return true;
  } catch (e) {
    console.warn('Could not create recovery save:', e);
    return false;
  }
}

function saveGameV147() {
  try {
    backupCurrentSaveV147();
    const payload = JSON.stringify(getSavePayload());
    localStorage.setItem(SAVE_KEY, payload);
    const check = localStorage.getItem(SAVE_KEY);
    if (check !== payload) throw new Error('Save verification failed');
    return true;
  } catch (e) {
    console.warn('Save failed:', e);
    return false;
  }
}

function loadLocalSaveV147() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      alert('No saved journey was found in this browser.');
      return false;
    }
    const data = JSON.parse(raw);
    if (!isValidCodexSaveV147(data)) throw new Error('Invalid save structure');
    if (!applySaveData(data)) throw new Error('Save could not be applied');
    beginGame();
    showNotification('Saved journey loaded');
    return true;
  } catch (e) {
    alert('The local save could not be read. Your recovery save was not changed.');
    return false;
  }
}

function loadRecoverySaveV147() {
  try {
    const raw = localStorage.getItem(RECOVERY_SAVE_KEY_V147);
    if (!raw) {
      alert('No recovery save is available on this browser.');
      return false;
    }
    const data = JSON.parse(raw);
    if (!isValidCodexSaveV147(data) || !applySaveData(data)) throw new Error('Invalid recovery save');
    // Do not overwrite the recovery copy while restoring it.
    localStorage.setItem(SAVE_KEY, raw);
    beginGame();
    showNotification('Recovery save loaded');
    return true;
  } catch (e) {
    alert('The recovery save could not be read.');
    return false;
  }
}

function startNewGameV147() {
  if (hasSavedGame()) {
    const ok=confirm('Start a new game? Your current save will be kept as a recovery save.');
    if (!ok) return;
    backupCurrentSaveV147();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }
  beginGame();
}

function saveAndVerifyV147() {
  if (saveGameV147()) {
    const s=codexSaveStatusV146 ? codexSaveStatusV146() : {};
    const bits=[];
    if (s.level!=null) bits.push('Level '+s.level);
    if (s.quests!=null) bits.push(s.quests+' quests');
    alert('Save verified' + (bits.length ? ' — '+bits.join(' · ') : '') + '.');
  } else {
    alert('Save could not be verified. Your previous save was not intentionally removed.');
  }
}

/* SAVE_UI_V146 */
function codexSaveStatusV146() {
  try {
    const raw = localStorage.getItem('aethonCodexSave');
    if (!raw) return { exists:false, valid:false };
    const data = JSON.parse(raw);
    return {
      exists:true,
      valid:true,
      level:data.level ?? data.playerLevel ?? null,
      quests:Array.isArray(data.quests) ? data.quests.length :
             (Array.isArray(data.questLog) ? data.questLog.length : null),
      chapters:Array.isArray(data.chapters) ? data.chapters.length :
                (Array.isArray(data.completedChapters) ? data.completedChapters.length : null)
    };
  } catch (e) {
    return { exists:true, valid:false };
  }
}

function loadLocalSaveV146() {
  const status = codexSaveStatusV146();
  if (!status.exists) {
    alert('No local save was found on this browser.');
    return false;
  }
  if (!status.valid) {
    alert('The local save exists but could not be read. Use Import Backup with a verified JSON save.');
    return false;
  }
  try {
    if (typeof loadGameFromStorage === 'function') {
      loadGameFromStorage();
    } else if (typeof loadGame === 'function') {
      loadGame();
    } else {
      throw new Error('No local load function available.');
    }
    return true;
  } catch (e) {
    alert('Could not load the local save. Your existing save was not overwritten.');
    return false;
  }
}

function saveLocalAndVerifyV146() {
  try {
    if (typeof saveGame === 'function') saveGame();
    const status = codexSaveStatusV146();
    if (status.valid) {
      const parts = [];
      if (status.level != null) parts.push('Level ' + status.level);
      if (status.quests != null) parts.push(status.quests + ' quests');
      alert('Save verified' + (parts.length ? ' — ' + parts.join(' · ') : '') + '.');
      return true;
    }
    alert('Save was not verified. No backup was removed.');
    return false;
  } catch (e) {
    alert('Save failed. Your previous save was not intentionally removed.');
    return false;
  }
}

/* SAVE_INTEGRITY_CHECK_V1 */
function runSaveIntegrityCheckV1() {
  const raw = localStorage.getItem('aethonCodexSave');
  if (!raw) return { exists:false, valid:false, reason:'No save found' };
  try {
    const data = JSON.parse(raw);
    const checks = {
      chapters: Array.isArray(data.chapters) || Array.isArray(data.completedChapters),
      quests: Array.isArray(data.quests) || Array.isArray(data.questLog) || !!data.quests,
      party: Array.isArray(data.party),
      level: data.level !== undefined || data.playerLevel !== undefined,
      gold: data.gold !== undefined,
      inventory: Array.isArray(data.inventory) || !!data.inventory
    };
    return {
      exists:true,
      valid:Object.values(checks).filter(Boolean).length >= 3,
      checks
    };
  } catch (e) {
    return { exists:true, valid:false, reason:'Save JSON could not be parsed' };
  }
}

