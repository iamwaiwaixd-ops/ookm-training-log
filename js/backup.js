/**
 * OOKM Fitness Volume Tracker - Automatic Local Backup, Snapshots, Restore & Export Reminder
 *
 * Design goals:
 * - Dedicated IndexedDB (`ookm_volume_tracker_snapshots_db`, v1) so the primary
 *   `ookm_volume_tracker_db` (v1) and `localStorage` fallback schema (`ookm_fallback_store_v1`)
 *   remain 100% untouched and backward compatible.
 * - Graceful degradation: if IndexedDB is unavailable or fails, workout logging NEVER breaks,
 *   and existing user data is NEVER overwritten with empty data.
 * - Content-hash deduplication + debounced auto-backup on mutations + startup catch-up sync.
 * - Retention policy: max 15 total snapshots, max 3 auto snapshots per calendar day,
 *   while prioritizing up to 5 recent `pre-restore` undo snapshots.
 * - Strict schema & hash validation before restoring, plus automatic `pre-restore` snapshot.
 * - Non-intrusive 7-day export reminder (only when data changed since last export) with snooze.
 */

import { db, SCHEMA_VERSION, generateId, getActiveUserId, getTodayDateStr } from './db.js';

export const SNAPSHOT_DB_NAME = 'ookm_volume_tracker_snapshots_db';
export const SNAPSHOT_DB_VERSION = 1;
export const SNAPSHOT_STORE = 'snapshots';
export const BACKUP_META_KEY = 'ookm_backup_meta_v1';

export const MAX_TOTAL_SNAPSHOTS = 15;
export const MAX_AUTO_SNAPSHOTS_PER_DAY = 3;
export const MAX_PRE_RESTORE_SNAPSHOTS = 5;
export const AUTO_SNAPSHOT_DEBOUNCE_MS = 1200;
export const EXPORT_REMINDER_DAYS = 7;
export const EXPORT_REMINDER_MS = EXPORT_REMINDER_DAYS * 24 * 60 * 60 * 1000;
export const EXPORT_SNOOZE_DAYS = 3;
export const EXPORT_SNOOZE_MS = EXPORT_SNOOZE_DAYS * 24 * 60 * 60 * 1000;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Deterministic 64-bit (two 32-bit FNV-1a lanes) hash for fast offline content dedup & integrity.
 */
export function hashString(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (ch + (i & 0xff));
    h2 = Math.imul(h2, 0x01000193);
  }
  return `h1-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Canonicalize training records (workouts + customExercises) for deterministic hashing.
 * Volatile metadata (exportedAt, sync.version, updatedAt) is excluded so identical
 * training data always hashes identically and avoids duplicate snapshots.
 */
export function canonicalizeRecords(payload) {
  const workouts = Array.isArray(payload?.workouts) ? payload.workouts : [];
  const customExercises = Array.isArray(payload?.customExercises) ? payload.customExercises : [];

  const normWorkouts = workouts
    .map((w) => ({
      id: String(w?.id || ''),
      date: String(w?.date || ''),
      entries: (Array.isArray(w?.entries) ? w.entries : []).map((e) => ({
        id: String(e?.id || ''),
        exerciseId: String(e?.exerciseId || ''),
        groupId: e?.groupId ? String(e.groupId) : null,
        groupType: e?.groupType === 'superset' || e?.groupType === 'giant' ? e.groupType : null,
        sets: (Array.isArray(e?.sets) ? e.sets : []).map((s) => ({
          id: String(s?.id || ''),
          weight: s?.weight === '' || s?.weight === null || s?.weight === undefined ? '' : Number(s.weight),
          reps: s?.reps === '' || s?.reps === null || s?.reps === undefined ? '' : Number(s.reps),
          rir: Number.isFinite(Number(s?.rir)) ? Number(s.rir) : 2,
          completed: s?.completed !== false,
          setType: s?.setType === 'drop' ? 'drop' : 'normal'
        }))
      }))
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  const normCustom = customExercises
    .map((c) => ({
      id: String(c?.id || ''),
      nameEn: String(c?.nameEn || ''),
      nameZh: c?.nameZh ? String(c.nameZh) : null,
      primaryMuscles: Array.isArray(c?.primaryMuscles) ? [...c.primaryMuscles].sort() : [],
      secondaryMuscles: Array.isArray(c?.secondaryMuscles) ? [...c.secondaryMuscles].sort() : [],
      equipment: Array.isArray(c?.equipment) ? [...c.equipment].sort() : []
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return JSON.stringify({ workouts: normWorkouts, customExercises: normCustom });
}

export function computeRecordsHash(payload) {
  return hashString(canonicalizeRecords(payload));
}

export function countPayloadStats(payload) {
  const workouts = Array.isArray(payload?.workouts) ? payload.workouts : [];
  const customExercises = Array.isArray(payload?.customExercises) ? payload.customExercises : [];
  let entryCount = 0;
  let setCount = 0;
  for (const w of workouts) {
    const entries = Array.isArray(w?.entries) ? w.entries : [];
    entryCount += entries.length;
    for (const e of entries) {
      if (Array.isArray(e?.sets)) setCount += e.sets.length;
    }
  }
  return {
    workoutCount: workouts.length,
    entryCount,
    setCount,
    customExerciseCount: customExercises.length
  };
}

/**
 * Strict schema validation for backup payloads & snapshots.
 * Prevents corrupted, truncated, or malformed snapshots from overwriting live data.
 */
export function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, error: 'Payload is not an object' };
  }
  if (payload.schemaVersion !== undefined) {
    const sv = Number(payload.schemaVersion);
    if (!Number.isInteger(sv) || sv < 1 || sv > SCHEMA_VERSION) {
      return { valid: false, error: `Unsupported schemaVersion: ${payload.schemaVersion}` };
    }
  }
  if (!Array.isArray(payload.workouts)) {
    return { valid: false, error: 'Missing workouts array' };
  }
  for (let i = 0; i < payload.workouts.length; i++) {
    const w = payload.workouts[i];
    if (!w || typeof w !== 'object' || Array.isArray(w)) {
      return { valid: false, error: `Invalid workout at index ${i}` };
    }
    if (typeof w.date !== 'string' || !DATE_RE.test(w.date)) {
      return { valid: false, error: `Invalid workout date at index ${i}` };
    }
    if (!Array.isArray(w.entries)) {
      return { valid: false, error: `Invalid workout entries at index ${i}` };
    }
    for (let j = 0; j < w.entries.length; j++) {
      const e = w.entries[j];
      if (!e || typeof e !== 'object' || Array.isArray(e)) {
        return { valid: false, error: `Invalid entry at workout ${i}, entry ${j}` };
      }
      if (typeof e.exerciseId !== 'string' || !e.exerciseId.trim()) {
        return { valid: false, error: `Missing exerciseId at workout ${i}, entry ${j}` };
      }
      if (!Array.isArray(e.sets)) {
        return { valid: false, error: `Invalid sets array at workout ${i}, entry ${j}` };
      }
      for (let k = 0; k < e.sets.length; k++) {
        const s = e.sets[k];
        if (!s || typeof s !== 'object' || Array.isArray(s)) {
          return { valid: false, error: `Invalid set at workout ${i}, entry ${j}, set ${k}` };
        }
      }
    }
  }

  if (payload.customExercises !== undefined) {
    if (!Array.isArray(payload.customExercises)) {
      return { valid: false, error: 'Invalid customExercises array' };
    }
    for (let i = 0; i < payload.customExercises.length; i++) {
      const c = payload.customExercises[i];
      if (!c || typeof c !== 'object' || Array.isArray(c)) {
        return { valid: false, error: `Invalid custom exercise at index ${i}` };
      }
      if (!c.nameEn && !c.nameZh) {
        return { valid: false, error: `Custom exercise missing name at index ${i}` };
      }
    }
  }

  if (payload.settings !== undefined && payload.settings !== null) {
    if (typeof payload.settings !== 'object' || Array.isArray(payload.settings)) {
      return { valid: false, error: 'Invalid settings object' };
    }
  }

  return { valid: true };
}

export function validateSnapshotRecord(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    return { valid: false, error: 'Snapshot record is missing or malformed' };
  }
  const payloadCheck = validateBackupPayload(snapshot.payload);
  if (!payloadCheck.valid) {
    return payloadCheck;
  }
  if (snapshot.contentHash) {
    const actualHash = computeRecordsHash(snapshot.payload);
    if (actualHash !== snapshot.contentHash) {
      return { valid: false, error: 'Snapshot checksum mismatch (corrupted data)' };
    }
  }
  return { valid: true };
}

function getLocalDateStrFromIso(iso) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return getTodayDateStr();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function findEarliestRecordTimeMs(payload) {
  let earliest = Infinity;
  const workouts = Array.isArray(payload?.workouts) ? payload.workouts : [];
  for (const w of workouts) {
    if (w?.createdAt) {
      const ts = Date.parse(w.createdAt);
      if (Number.isFinite(ts) && ts < earliest) earliest = ts;
    }
    if (typeof w?.date === 'string' && DATE_RE.test(w.date)) {
      const [y, m, d] = w.date.split('-').map(Number);
      const ts = new Date(y, m - 1, d).getTime();
      if (Number.isFinite(ts) && ts < earliest) earliest = ts;
    }
  }
  const custom = Array.isArray(payload?.customExercises) ? payload.customExercises : [];
  for (const c of custom) {
    if (c?.createdAt) {
      const ts = Date.parse(c.createdAt);
      if (Number.isFinite(ts) && ts < earliest) earliest = ts;
    }
  }
  return Number.isFinite(earliest) ? earliest : null;
}

function defaultUserMeta() {
  return {
    dataVersion: 0,
    lastContentHash: '',
    lastChangeAt: null,
    firstDataAt: null,
    lastExportedAt: null,
    lastExportedVersion: 0,
    lastExportedHash: '',
    snoozedUntil: null
  };
}

function triggerJsonDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 500);
}

class BackupManager {
  constructor() {
    this.snapshotDb = null;
    this.idbAvailable = true;
    this._initPromise = null;
    this._debounceTimer = null;
    this._pendingReason = null;
    this._snapshotInFlight = null;
    this._statusListeners = new Set();
  }

  onStatusChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this._statusListeners.add(listener);
    return () => this._statusListeners.delete(listener);
  }

  _emitStatusChange() {
    for (const listener of this._statusListeners) {
      try {
        listener();
      } catch (err) {
        console.warn('Backup status listener error:', err);
      }
    }
  }

  // ---- Lightweight metadata in localStorage (separate from ookm_fallback_store_v1) ----
  _readAllMeta() {
    try {
      const raw = localStorage.getItem(BACKUP_META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage unavailable / parse errors
    }
    return {};
  }

  _writeAllMeta(allMeta) {
    try {
      localStorage.setItem(BACKUP_META_KEY, JSON.stringify(allMeta));
    } catch {
      // Ignore quota/private-mode errors
    }
  }

  getMeta(userId = getActiveUserId()) {
    const all = this._readAllMeta();
    return { ...defaultUserMeta(), ...(all[userId] || {}) };
  }

  _saveMeta(partial, userId = getActiveUserId()) {
    const all = this._readAllMeta();
    const next = { ...defaultUserMeta(), ...(all[userId] || {}), ...partial };
    all[userId] = next;
    this._writeAllMeta(all);
    return next;
  }

  // ---- Dedicated IndexedDB for Snapshots ----
  async init() {
    if (this.snapshotDb) return true;
    if (!this.idbAvailable) return false;
    if (typeof indexedDB === 'undefined') {
      this.idbAvailable = false;
      return false;
    }
    if (this._initPromise) return this._initPromise;

    this._initPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(SNAPSHOT_DB_NAME, SNAPSHOT_DB_VERSION);
        req.onupgradeneeded = (event) => {
          const idb = event.target.result;
          if (!idb.objectStoreNames.contains(SNAPSHOT_STORE)) {
            const store = idb.createObjectStore(SNAPSHOT_STORE, { keyPath: 'id' });
            store.createIndex('by_userId', 'userId', { unique: false });
            store.createIndex('by_createdAt', 'createdAt', { unique: false });
          }
        };
        req.onsuccess = () => {
          this.snapshotDb = req.result;
          this.snapshotDb.onclose = () => {
            this.snapshotDb = null;
          };
          this.idbAvailable = true;
          resolve(true);
        };
        req.onerror = () => {
          console.warn('Snapshot IndexedDB unavailable:', req.error);
          this.idbAvailable = false;
          resolve(false);
        };
        req.onblocked = () => {
          console.warn('Snapshot IndexedDB open blocked');
          resolve(false);
        };
      } catch (err) {
        console.warn('Snapshot IndexedDB init failed:', err);
        this.idbAvailable = false;
        resolve(false);
      }
    }).finally(() => {
      this._initPromise = null;
    });

    return this._initPromise;
  }

  isAvailable() {
    return this.idbAvailable && typeof indexedDB !== 'undefined';
  }

  async _getAllSnapshotsRaw(userId = getActiveUserId()) {
    const ok = await this.init();
    if (!ok || !this.snapshotDb) return [];
    return new Promise((resolve, reject) => {
      try {
        const tx = this.snapshotDb.transaction(SNAPSHOT_STORE, 'readonly');
        const idx = tx.objectStore(SNAPSHOT_STORE).index('by_userId');
        const req = idx.getAll(userId);
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? req.result : [];
          list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async _getSnapshotById(id) {
    const ok = await this.init();
    if (!ok || !this.snapshotDb) return null;
    return new Promise((resolve, reject) => {
      try {
        const tx = this.snapshotDb.transaction(SNAPSHOT_STORE, 'readonly');
        const req = tx.objectStore(SNAPSHOT_STORE).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  async _putSnapshotRaw(record) {
    const ok = await this.init();
    if (!ok || !this.snapshotDb) return false;
    return new Promise((resolve, reject) => {
      try {
        const tx = this.snapshotDb.transaction(SNAPSHOT_STORE, 'readwrite');
        tx.objectStore(SNAPSHOT_STORE).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Snapshot transaction aborted'));
      } catch (err) {
        reject(err);
      }
    });
  }

  async _deleteSnapshotsRaw(ids) {
    if (!ids.length) return;
    const ok = await this.init();
    if (!ok || !this.snapshotDb) return;
    return new Promise((resolve, reject) => {
      try {
        const tx = this.snapshotDb.transaction(SNAPSHOT_STORE, 'readwrite');
        const store = tx.objectStore(SNAPSHOT_STORE);
        for (const id of ids) {
          store.delete(id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * Synchronize dataVersion / contentHash metadata against current live records.
   */
  _syncMetaWithPayload(payload, userId = getActiveUserId(), nowIso = new Date().toISOString()) {
    const meta = this.getMeta(userId);
    const hash = computeRecordsHash(payload);
    const stats = countPayloadStats(payload);
    const hasData = stats.workoutCount > 0 || stats.customExerciseCount > 0;

    let firstDataAt = meta.firstDataAt;
    if (hasData) {
      const earliestMs = findEarliestRecordTimeMs(payload);
      if (earliestMs) {
        const earliestIso = new Date(earliestMs).toISOString();
        if (!firstDataAt || earliestIso < firstDataAt) {
          firstDataAt = earliestIso;
        }
      } else if (!firstDataAt) {
        firstDataAt = nowIso;
      }
    }

    const hashChanged = hash !== meta.lastContentHash;
    let nextVersion = meta.dataVersion || 0;
    let nextChangeAt = meta.lastChangeAt;

    if (hashChanged) {
      if (hasData || meta.dataVersion > 0) {
        nextVersion = (meta.dataVersion || 0) + 1;
        nextChangeAt = nowIso;
      }
    } else if (hasData && nextVersion === 0) {
      nextVersion = 1;
      nextChangeAt = nextChangeAt || nowIso;
    }

    const updated = this._saveMeta({
      dataVersion: nextVersion,
      lastContentHash: hash,
      lastChangeAt: nextChangeAt,
      firstDataAt
    }, userId);

    return { meta: updated, hash, stats, hasData, hashChanged };
  }

  /**
   * Retention cleanup:
   * - Max MAX_AUTO_SNAPSHOTS_PER_DAY (3) non-pre-restore snapshots per calendar day
   * - Max MAX_PRE_RESTORE_SNAPSHOTS (5) pre-restore snapshots
   * - Max MAX_TOTAL_SNAPSHOTS (15) overall (pruning oldest regular snapshots first)
   */
  async pruneSnapshots(userId = getActiveUserId()) {
    try {
      const all = await this._getAllSnapshotsRaw(userId);
      if (!all.length) return 0;

      const toDelete = new Set();
      const preRestore = [];
      const regular = [];

      for (const snap of all) {
        if (snap.reason === 'pre-restore') preRestore.push(snap);
        else regular.push(snap);
      }

      // 1. Cap per-day regular snapshots (keep newest MAX_AUTO_SNAPSHOTS_PER_DAY per date)
      const byDay = new Map();
      const keptRegular = [];
      for (const snap of regular) {
        const dayKey = snap.date || getLocalDateStrFromIso(snap.createdAt);
        const count = byDay.get(dayKey) || 0;
        if (count < MAX_AUTO_SNAPSHOTS_PER_DAY) {
          byDay.set(dayKey, count + 1);
          keptRegular.push(snap);
        } else {
          toDelete.add(snap.id);
        }
      }

      // 2. Cap pre-restore snapshots
      const keptPreRestore = [];
      for (let i = 0; i < preRestore.length; i++) {
        if (i < MAX_PRE_RESTORE_SNAPSHOTS) {
          keptPreRestore.push(preRestore[i]);
        } else {
          toDelete.add(preRestore[i].id);
        }
      }

      // 3. Enforce total snapshot cap (prune oldest regular first, then oldest pre-restore)
      let overflow = (keptRegular.length + keptPreRestore.length) - MAX_TOTAL_SNAPSHOTS;
      for (let i = keptRegular.length - 1; i >= 0 && overflow > 0; i--) {
        toDelete.add(keptRegular[i].id);
        overflow--;
      }
      for (let i = keptPreRestore.length - 1; i >= 0 && overflow > 0; i--) {
        toDelete.add(keptPreRestore[i].id);
        overflow--;
      }

      const ids = Array.from(toDelete);
      if (ids.length > 0) {
        await this._deleteSnapshotsRaw(ids);
      }
      return ids.length;
    } catch (err) {
      console.warn('Snapshot pruning skipped:', err);
      return 0;
    }
  }

  async listSnapshots(userId = getActiveUserId()) {
    try {
      return await this._getAllSnapshotsRaw(userId);
    } catch (err) {
      console.warn('Failed to list snapshots:', err);
      return [];
    }
  }

  /**
   * Create a snapshot of current full local data in IndexedDB.
   * Deduplicates against the latest snapshot's contentHash unless `force: true`.
   */
  async createSnapshot({
    reason = 'auto',
    force = false,
    skipEmpty = false,
    userId = getActiveUserId(),
    nowIso = new Date().toISOString()
  } = {}) {
    // Serialize concurrent snapshot writes so dedup & pruning stay race-free
    const run = async () => {
      try {
        const payload = await db.exportAllData(userId);
        const validation = validateBackupPayload(payload);
        if (!validation.valid) {
          console.warn('Skipping snapshot due to invalid live payload:', validation.error);
          return { saved: false, skipped: true, reason: 'invalid-payload' };
        }

        const { meta, hash, stats, hasData } = this._syncMetaWithPayload(payload, userId, nowIso);

        if (skipEmpty && !hasData) {
          this._emitStatusChange();
          return { saved: false, skipped: true, reason: 'empty' };
        }

        const existing = await this._getAllSnapshotsRaw(userId);
        if (!this.isAvailable()) {
          this._emitStatusChange();
          return { saved: false, skipped: true, reason: 'idb-unavailable' };
        }

        const latest = existing[0] || null;
        if (!force && latest && latest.contentHash === hash) {
          this._emitStatusChange();
          return { saved: false, skipped: true, reason: 'duplicate', snapshot: latest };
        }

        // Never create an automatic empty snapshot if there are no prior snapshots
        if (!force && !hasData && !latest) {
          this._emitStatusChange();
          return { saved: false, skipped: true, reason: 'empty-initial' };
        }

        const record = {
          id: generateId('snap'),
          userId,
          createdAt: nowIso,
          date: getLocalDateStrFromIso(nowIso),
          reason,
          schemaVersion: SCHEMA_VERSION,
          dataVersion: meta.dataVersion || 1,
          contentHash: hash,
          workoutCount: stats.workoutCount,
          entryCount: stats.entryCount,
          setCount: stats.setCount,
          customExerciseCount: stats.customExerciseCount,
          payload
        };

        const written = await this._putSnapshotRaw(record);
        if (!written) {
          return { saved: false, skipped: true, reason: 'write-unavailable' };
        }

        await this.pruneSnapshots(userId);
        this._emitStatusChange();
        return { saved: true, skipped: false, snapshot: record };
      } catch (err) {
        console.warn('Auto snapshot failed gracefully:', err);
        return { saved: false, skipped: false, error: err };
      }
    };

    const next = (this._snapshotInFlight || Promise.resolve()).then(run, run);
    this._snapshotInFlight = next.finally(() => {
      if (this._snapshotInFlight === next) this._snapshotInFlight = null;
    });
    return next;
  }

  /**
   * Debounced auto-backup triggered on workout / custom exercise mutations.
   */
  scheduleAutoSnapshot(reason = 'auto', delayMs = AUTO_SNAPSHOT_DEBOUNCE_MS) {
    this._pendingReason = reason;
    if (this._debounceTimer) clearTimeout(this._debounceTimer);
    this._debounceTimer = setTimeout(() => {
      const r = this._pendingReason || 'auto';
      this._debounceTimer = null;
      this._pendingReason = null;
      this.createSnapshot({ reason: r });
    }, delayMs);
  }

  async flushPendingSnapshot() {
    if (this._debounceTimer) {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = null;
      const r = this._pendingReason || 'auto';
      this._pendingReason = null;
      return this.createSnapshot({ reason: r });
    }
    if (this._snapshotInFlight) {
      return this._snapshotInFlight;
    }
    return null;
  }

  /**
   * Called on app boot: ensures metadata is synced and takes a catch-up snapshot
   * if current non-empty data differs from the latest snapshot.
   */
  async syncOnBoot(userId = getActiveUserId()) {
    try {
      return await this.createSnapshot({
        reason: 'boot-sync',
        force: false,
        skipEmpty: true,
        userId
      });
    } catch (err) {
      console.warn('Boot snapshot sync failed gracefully:', err);
      return { saved: false, error: err };
    }
  }

  /**
   * Validate a snapshot by ID before confirmation or restore.
   */
  async inspectSnapshotForRestore(snapshotId) {
    const snap = await this._getSnapshotById(snapshotId);
    if (!snap) {
      return { valid: false, error: 'Snapshot not found', snapshot: null };
    }
    const check = validateSnapshotRecord(snap);
    return { ...check, snapshot: snap };
  }

  /**
   * Restore a snapshot safely:
   * 1. Validate snapshot schema + contentHash integrity BEFORE touching live data.
   * 2. Automatically create a `pre-restore` snapshot of current live data for undo.
   * 3. Restore via db.importAllData(snapshot.payload).
   * 4. Sync backup metadata to reflect the restored state.
   */
  async restoreSnapshot(snapshotId, userId = getActiveUserId()) {
    await this.flushPendingSnapshot();

    const snap = await this._getSnapshotById(snapshotId);
    if (!snap) {
      throw new Error('找不到指定快照');
    }

    const check = validateSnapshotRecord(snap);
    if (!check.valid) {
      const err = new Error(check.error || 'Invalid snapshot');
      err.code = 'INVALID_SNAPSHOT';
      throw err;
    }

    // Create safety pre-restore snapshot first so user can always undo
    const preRestoreRes = await this.createSnapshot({
      reason: 'pre-restore',
      force: true,
      skipEmpty: false,
      userId
    });
    if (!preRestoreRes.saved && preRestoreRes.error) {
      console.warn('Pre-restore safety snapshot failed:', preRestoreRes.error);
    }

    const restoreResult = await db.importAllData(snap.payload, userId);

    // Sync metadata with restored state (without creating an extra duplicate auto-snapshot)
    const freshPayload = await db.exportAllData(userId);
    this._syncMetaWithPayload(freshPayload, userId);
    this._emitStatusChange();

    return {
      ...restoreResult,
      restoredSnapshotId: snap.id,
      preRestoreSnapshotId: preRestoreRes?.snapshot?.id || null
    };
  }

  /**
   * Called after manual JSON file import so version & snapshot metadata stay accurate.
   */
  async syncAfterExternalImport(userId = getActiveUserId()) {
    return this.createSnapshot({
      reason: 'auto',
      force: false,
      skipEmpty: true,
      userId
    });
  }

  // ---- Export & 7-Day Export Reminder ----

  async exportBackupJson(userId = getActiveUserId()) {
    const payload = await db.exportAllData(userId);
    const { meta, hash } = this._syncMetaWithPayload(payload, userId);
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    triggerJsonDownload(blob, `ookm-fitness-backup-${getTodayDateStr()}.json`);
    this.markExportSucceeded({
      version: meta.dataVersion,
      contentHash: hash,
      userId
    });
    return { payload, meta: this.getMeta(userId) };
  }

  markExportSucceeded({ version, contentHash, userId = getActiveUserId(), nowIso = new Date().toISOString() } = {}) {
    const meta = this.getMeta(userId);
    const updated = this._saveMeta({
      lastExportedAt: nowIso,
      lastExportedVersion: version !== undefined ? version : meta.dataVersion,
      lastExportedHash: contentHash !== undefined ? contentHash : meta.lastContentHash,
      snoozedUntil: null
    }, userId);
    this._emitStatusChange();
    return updated;
  }

  snoozeExportReminder({ days = EXPORT_SNOOZE_DAYS, userId = getActiveUserId(), nowMs = Date.now() } = {}) {
    const untilIso = new Date(nowMs + days * 24 * 60 * 60 * 1000).toISOString();
    const updated = this._saveMeta({ snoozedUntil: untilIso }, userId);
    this._emitStatusChange();
    return updated;
  }

  /**
   * Evaluate whether the non-intrusive export reminder should be shown.
   * Criteria:
   * 1. User has at least 1 workout or custom exercise.
   * 2. Not currently snoozed.
   * 3. Training data has changed since last export (dataVersion > lastExportedVersion && hash differs).
   * 4. More than 7 days since last export (or since first record if never exported).
   */
  getExportReminderStatus({ workouts = [], customExercises = [], userId = getActiveUserId(), nowMs = Date.now() } = {}) {
    const meta = this.getMeta(userId);
    const hasData = (Array.isArray(workouts) && workouts.length > 0)
      || (Array.isArray(customExercises) && customExercises.length > 0);

    if (!hasData) {
      return { shouldShow: false, reason: 'no-data', daysSinceExport: 0, meta };
    }

    if (meta.snoozedUntil) {
      const snoozeMs = Date.parse(meta.snoozedUntil);
      if (Number.isFinite(snoozeMs) && nowMs < snoozeMs) {
        return { shouldShow: false, reason: 'snoozed', daysSinceExport: 0, meta };
      }
    }

    const hasChangesSinceExport = !meta.lastExportedAt
      ? (meta.dataVersion > 0 || hasData)
      : (meta.dataVersion > (meta.lastExportedVersion || 0) && meta.lastContentHash !== meta.lastExportedHash);

    if (!hasChangesSinceExport) {
      return { shouldShow: false, reason: 'no-changes-since-export', daysSinceExport: 0, meta };
    }

    let baselineMs = null;
    if (meta.lastExportedAt) {
      baselineMs = Date.parse(meta.lastExportedAt);
    } else if (meta.firstDataAt) {
      baselineMs = Date.parse(meta.firstDataAt);
    } else {
      baselineMs = findEarliestRecordTimeMs({ workouts, customExercises });
    }

    if (!Number.isFinite(baselineMs)) {
      return { shouldShow: false, reason: 'no-baseline', daysSinceExport: 0, meta };
    }

    const elapsedMs = nowMs - baselineMs;
    const daysSinceExport = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
    const shouldShow = elapsedMs >= EXPORT_REMINDER_MS;

    return {
      shouldShow,
      reason: shouldShow ? 'overdue-with-changes' : 'within-window',
      daysSinceExport,
      neverExported: !meta.lastExportedAt,
      meta
    };
  }
}

export const backupManager = new BackupManager();
