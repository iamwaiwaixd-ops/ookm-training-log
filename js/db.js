/**
 * OOKM Fitness Volume Tracker - Local Storage Repository (IndexedDB)
 * Designed with multi-user & future sync extensibility (userId + version + timestamps),
 * while running 100% locally offline for single-user v1.
 */

const DB_NAME = 'ookm_volume_tracker_db';
const DB_VERSION = 1;
const DEFAULT_USER_ID = 'local-default';
const ACTIVE_USER_KEY = 'ookm_active_user_id';
const FALLBACK_KEY = 'ookm_fallback_store_v1';

export const SCHEMA_VERSION = 1;

export function generateId(prefix = '') {
  const raw = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${raw}` : raw;
}

export function getTodayDateStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getActiveUserId() {
  try {
    return localStorage.getItem(ACTIVE_USER_KEY) || DEFAULT_USER_ID;
  } catch {
    return DEFAULT_USER_ID;
  }
}

export function setActiveUserId(userId) {
  try {
    localStorage.setItem(ACTIVE_USER_KEY, userId || DEFAULT_USER_ID);
  } catch {
    // ignore storage quota errors
  }
}

export function defaultSettings(userId = DEFAULT_USER_ID) {
  return {
    userId,
    defaultRestSeconds: 90,
    restTimerSound: true,
    restTimerSoundType: 'gym-bell',
    restTimerVibrate: true,
    language: 'zh-Hant',
    updatedAt: new Date().toISOString()
  };
}

class StorageRepository {
  constructor() {
    this.db = null;
    this.useFallback = false;
    this._mutationListeners = new Set();
  }

  onMutation(listener) {
    if (typeof listener !== 'function') return () => {};
    this._mutationListeners.add(listener);
    return () => this._mutationListeners.delete(listener);
  }

  _notifyMutation(info) {
    for (const listener of this._mutationListeners) {
      try {
        listener(info);
      } catch (err) {
        console.warn('DB mutation listener error:', err);
      }
    }
  }

  async init() {
    if (this.db || this.useFallback) return;
    if (typeof indexedDB === 'undefined') {
      this.useFallback = true;
      return;
    }

    try {
      this.db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains('profiles')) {
            db.createObjectStore('profiles', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('workouts')) {
            const ws = db.createObjectStore('workouts', { keyPath: 'id' });
            ws.createIndex('by_userId', 'userId', { unique: false });
            ws.createIndex('by_userId_date', ['userId', 'date'], { unique: false });
          }
          if (!db.objectStoreNames.contains('customExercises')) {
            const cs = db.createObjectStore('customExercises', { keyPath: 'id' });
            cs.createIndex('by_userId', 'userId', { unique: false });
          }
          if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings', { keyPath: 'userId' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      await this._ensureDefaultProfile();
    } catch (err) {
      console.warn('IndexedDB unavailable, falling back to localStorage:', err);
      this.useFallback = true;
    }
  }

  async _ensureDefaultProfile() {
    const userId = getActiveUserId();
    const existing = await this._get('profiles', userId);
    if (!existing) {
      const now = new Date().toISOString();
      await this._put('profiles', {
        id: userId,
        name: '自己',
        role: 'self',
        createdAt: now,
        updatedAt: now
      });
    }
  }

  _readFallback() {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { profiles: {}, workouts: {}, customExercises: {}, settings: {} };
  }

  _writeFallback(data) {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
  }

  async _get(storeName, key) {
    if (this.useFallback) {
      const data = this._readFallback();
      return data[storeName]?.[key] ?? null;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async _getAllByUser(storeName, userId) {
    if (this.useFallback) {
      const data = this._readFallback();
      return Object.values(data[storeName] || {}).filter((item) => item.userId === userId);
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readonly');
      const idx = tx.objectStore(storeName).index('by_userId');
      const req = idx.getAll(userId);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async _put(storeName, value) {
    if (this.useFallback) {
      const data = this._readFallback();
      const keyField = storeName === 'settings' ? 'userId' : 'id';
      if (!data[storeName]) data[storeName] = {};
      data[storeName][value[keyField]] = value;
      this._writeFallback(data);
      return value;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).put(value);
      req.onsuccess = () => resolve(value);
      req.onerror = () => reject(req.error);
    });
  }

  async _delete(storeName, key) {
    if (this.useFallback) {
      const data = this._readFallback();
      if (data[storeName]) {
        delete data[storeName][key];
        this._writeFallback(data);
      }
      return;
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(storeName, 'readwrite');
      const req = tx.objectStore(storeName).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  // ---- Settings ----
  async getSettings(userId = getActiveUserId()) {
    await this.init();
    const saved = await this._get('settings', userId);
    return { ...defaultSettings(userId), ...(saved || {}), userId };
  }

  async saveSettings(partial, userId = getActiveUserId()) {
    await this.init();
    const current = await this.getSettings(userId);
    const next = {
      ...current,
      ...partial,
      userId,
      updatedAt: new Date().toISOString()
    };
    return this._put('settings', next);
  }

  // ---- Workouts ----
  async getWorkouts(userId = getActiveUserId()) {
    await this.init();
    const list = await this._getAllByUser('workouts', userId);
    // Sort newest date first, then newest updatedAt
    return list.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }

  async getWorkoutById(id) {
    await this.init();
    return this._get('workouts', id);
  }

  async getWorkoutByDate(date, userId = getActiveUserId()) {
    await this.init();
    const all = await this.getWorkouts(userId);
    return all.find((w) => w.date === date) || null;
  }

  async saveWorkout(workout, userId = getActiveUserId()) {
    await this.init();
    const now = new Date().toISOString();
    const record = {
      ...workout,
      id: workout.id || generateId('wk'),
      userId: workout.userId || userId,
      date: workout.date || getTodayDateStr(),
      entries: Array.isArray(workout.entries) ? workout.entries : [],
      createdAt: workout.createdAt || now,
      updatedAt: now,
      sync: {
        status: 'local',
        syncedAt: workout.sync?.syncedAt || null,
        version: (workout.sync?.version || 0) + 1
      }
    };
    const saved = await this._put('workouts', record);
    this._notifyMutation({ store: 'workouts', action: 'save', id: saved.id, userId: saved.userId });
    return saved;
  }

  async deleteWorkout(id) {
    await this.init();
    const res = await this._delete('workouts', id);
    this._notifyMutation({ store: 'workouts', action: 'delete', id, userId: getActiveUserId() });
    return res;
  }

  // ---- Custom Exercises ----
  async getCustomExercises(userId = getActiveUserId()) {
    await this.init();
    const list = await this._getAllByUser('customExercises', userId);
    return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  async saveCustomExercise(exercise, userId = getActiveUserId()) {
    await this.init();
    const now = new Date().toISOString();
    const record = {
      id: exercise.id || generateId('custom'),
      userId: exercise.userId || userId,
      nameEn: (exercise.nameEn || exercise.nameZh || '').trim(),
      nameZh: exercise.nameZh ? exercise.nameZh.trim() : null,
      primaryMuscles: Array.isArray(exercise.primaryMuscles) && exercise.primaryMuscles.length
        ? exercise.primaryMuscles
        : ['chest'],
      secondaryMuscles: Array.isArray(exercise.secondaryMuscles) ? exercise.secondaryMuscles : [],
      equipment: Array.isArray(exercise.equipment) && exercise.equipment.length
        ? exercise.equipment
        : ['自訂'],
      source: 'custom',
      createdAt: exercise.createdAt || now,
      updatedAt: now
    };
    const saved = await this._put('customExercises', record);
    this._notifyMutation({ store: 'customExercises', action: 'save', id: saved.id, userId: saved.userId });
    return saved;
  }

  async deleteCustomExercise(id) {
    await this.init();
    const res = await this._delete('customExercises', id);
    this._notifyMutation({ store: 'customExercises', action: 'delete', id, userId: getActiveUserId() });
    return res;
  }

  // ---- Backup Export / Import ----
  async exportAllData(userId = getActiveUserId()) {
    await this.init();
    const [profile, settings, workouts, customExercises] = await Promise.all([
      this._get('profiles', userId),
      this.getSettings(userId),
      this.getWorkouts(userId),
      this.getCustomExercises(userId)
    ]);

    return {
      app: 'OOKM Fitness Volume Tracker',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      userId,
      profile: profile || { id: userId, name: '自己', role: 'self' },
      settings,
      customExercises,
      workouts
    };
  }

  async importAllData(payload, userId = getActiveUserId()) {
    await this.init();
    if (!payload || typeof payload !== 'object') {
      throw new Error('JSON 格式唔正確');
    }
    if (!Array.isArray(payload.workouts)) {
      throw new Error('備份檔案缺少 workouts 資料');
    }

    // Clear existing user data before clean restore
    const existingWorkouts = await this.getWorkouts(userId);
    for (const w of existingWorkouts) {
      await this._delete('workouts', w.id);
    }
    const existingCustom = await this.getCustomExercises(userId);
    for (const c of existingCustom) {
      await this._delete('customExercises', c.id);
    }

    // Restore custom exercises
    const customList = Array.isArray(payload.customExercises) ? payload.customExercises : [];
    for (const ex of customList) {
      if (!ex || (!ex.nameEn && !ex.nameZh)) continue;
      await this._put('customExercises', {
        ...ex,
        id: ex.id || generateId('custom'),
        userId,
        source: 'custom'
      });
    }

    // Restore workouts with normalized fields
    let workoutCount = 0;
    for (const w of payload.workouts) {
      if (!w || !w.date || !Array.isArray(w.entries)) continue;
      await this._put('workouts', {
        ...w,
        id: w.id || generateId('wk'),
        userId,
        entries: w.entries.map((e) => ({
          id: e.id || generateId('ent'),
          exerciseId: e.exerciseId,
          exerciseSnapshot: e.exerciseSnapshot || null,
          groupId: typeof e.groupId === 'string' && e.groupId ? e.groupId : null,
          groupType: e.groupType === 'superset' || e.groupType === 'giant' ? e.groupType : null,
          sets: Array.isArray(e.sets) ? e.sets.map((s) => ({
            id: s.id || generateId('set'),
            weight: Number(s.weight) || 0,
            reps: Math.max(0, parseInt(s.reps, 10) || 0),
            rir: Math.min(5, Math.max(0, Number.isFinite(Number(s.rir)) ? Math.round(Number(s.rir)) : 2)),
            completed: s.completed !== false,
            completedAt: s.completedAt || null,
            setType: s.setType === 'drop' ? 'drop' : 'normal'
          })) : []
        }))
      });
      workoutCount++;
    }

    if (payload.settings && typeof payload.settings === 'object') {
      await this.saveSettings({
        defaultRestSeconds: Number(payload.settings.defaultRestSeconds) || 90,
        restTimerSound: payload.settings.restTimerSound !== false,
        restTimerSoundType: ['gym-bell', 'classic-beep', 'whistle', 'chime', 'alarm'].includes(payload.settings.restTimerSoundType) ? payload.settings.restTimerSoundType : 'gym-bell',
        restTimerVibrate: payload.settings.restTimerVibrate !== false,
        language: payload.settings.language === 'en' ? 'en' : 'zh-Hant'
      }, userId);
    }

    return {
      workoutsRestored: workoutCount,
      customExercisesRestored: customList.length
    };
  }
  _recordTime(r){ const t=Date.parse(r?.updatedAt||r?.sync?.syncedAt||r?.createdAt||''); return Number.isFinite(t)?t:0; }
  _mergeWorkout(existing,incoming,userId){
    const newer=this._recordTime(incoming)>=this._recordTime(existing)?incoming:existing;
    const entries=new Map();
    for(const e of [...(existing.entries||[]),...(incoming.entries||[])]){
      if(!e?.id){ entries.set(generateId('ent'),e); continue; }
      const prev=entries.get(e.id);
      if(!prev){ entries.set(e.id,JSON.parse(JSON.stringify(e))); continue; }
      const sets=new Map((prev.sets||[]).map(x=>[x.id||generateId('set'),x]));
      for(const set of e.sets||[]) sets.set(set.id||generateId('set'),set);
      entries.set(e.id,{...prev,...e,sets:[...sets.values()]});
    }
    return {...existing,...newer,id:existing.id,userId,entries:[...entries.values()],updatedAt:new Date(Math.max(this._recordTime(existing),this._recordTime(incoming))||Date.now()).toISOString()};
  }
  async mergeImportData(payload,userId=getActiveUserId(),dryRun=false){
    await this.init();
    if(!payload||!Array.isArray(payload.workouts)) throw new Error('備份檔案缺少 workouts 資料');
    const existing=await this.getWorkouts(userId); const byId=new Map(existing.map(w=>[w.id,w]));
    let added=0,updated=0,unchanged=0;
    for(const w of payload.workouts){
      if(!w||!w.date||!Array.isArray(w.entries)) continue;
      const id=w.id||generateId('wk'); const cur=byId.get(id);
      if(!cur){ added++; if(!dryRun) await this._put('workouts',{...w,id,userId}); byId.set(id,{...w,id,userId}); }
      else if(JSON.stringify(cur)===JSON.stringify({...w,id,userId})) unchanged++;
      else { updated++; const merged=this._mergeWorkout(cur,{...w,id},userId); if(!dryRun) await this._put('workouts',merged); byId.set(id,merged); }
    }
    const existingCustom=await this.getCustomExercises(userId); const customById=new Map(existingCustom.map(c=>[c.id,c])); let customAdded=0,customUpdated=0;
    for(const ex of Array.isArray(payload.customExercises)?payload.customExercises:[]){
      if(!ex||(!ex.nameEn&&!ex.nameZh)) continue; const id=ex.id||generateId('custom');
      if(!customById.has(id)) customAdded++; else if(JSON.stringify(customById.get(id))!==JSON.stringify({...ex,id,userId,source:'custom'})) customUpdated++;
      if(!dryRun) await this._put('customExercises',{...ex,id,userId,source:'custom'});
    }
    return {added,updated,unchanged,customAdded,customUpdated,workoutsRestored:added+updated};
  }

}

export const db = new StorageRepository();
