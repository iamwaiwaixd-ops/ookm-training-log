/**
 * Exercise Library Module
 * Loads bundled offline wger exercise dataset + user's custom exercises.
 * Provides fast bilingual (Traditional Chinese + English) search & muscle-group filtering.
 */

export const MUSCLE_GROUPS = [
  { key: 'chest',      label: '胸',    en: 'Chest' },
  { key: 'back',       label: '背',    en: 'Back' },
  { key: 'shoulders',  label: '肩',    en: 'Shoulders' },
  { key: 'biceps',     label: '二頭',  en: 'Biceps' },
  { key: 'triceps',    label: '三頭',  en: 'Triceps' },
  { key: 'quads',      label: '股四頭', en: 'Quads' },
  { key: 'hamstrings', label: '膕繩肌', en: 'Hamstrings' },
  { key: 'glutes',     label: '臀',    en: 'Glutes' },
  { key: 'calves',     label: '小腿',  en: 'Calves' },
  { key: 'core',       label: '核心',  en: 'Core' }
];

export const MUSCLE_MAP = Object.fromEntries(MUSCLE_GROUPS.map((m) => [m.key, m]));

export function getMuscleLabel(key) {
  return MUSCLE_MAP[key]?.label || key;
}

export function getExerciseDisplayName(ex) {
  if (!ex) return '未知動作';
  return ex.nameZh || ex.nameEn || '未知動作';
}

class ExerciseLibrary {
  constructor() {
    this.wgerExercises = [];
    this.customExercises = [];
    this.equipmentLabelsZh = {};
    this.meta = null;
    this.byId = new Map();
    this.loaded = false;
  }

  async load(customExercises = []) {
    if (!this.loaded) {
      const resp = await fetch('./data/wger-exercises.json');
      if (!resp.ok) {
        throw new Error('載入本機動作庫失敗');
      }
      const data = await resp.json();
      this.meta = data.meta || null;
      this.equipmentLabelsZh = data.equipmentLabelsZh || {};
      this.wgerExercises = (data.exercises || []).map((ex) => this._prepare(ex));
      this.loaded = true;
    }
    this.setCustomExercises(customExercises);
  }

  setCustomExercises(list = []) {
    this.customExercises = list.map((ex) => this._prepare(ex));
    this.byId.clear();
    for (const ex of this.wgerExercises) this.byId.set(ex.id, ex);
    for (const ex of this.customExercises) this.byId.set(ex.id, ex);
  }

  _prepare(ex) {
    const primary = Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles : [];
    const secondary = Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles : [];
    const equip = Array.isArray(ex.equipment) ? ex.equipment : [];
    const muscleSearchTokens = [...primary, ...secondary]
      .map((k) => `${getMuscleLabel(k)} ${MUSCLE_MAP[k]?.en || ''}`)
      .join(' ');
    const equipSearchTokens = equip
      .map((e) => `${e} ${this.equipmentLabelsZh[e] || ''}`)
      .join(' ');

    return {
      ...ex,
      primaryMuscles: primary,
      secondaryMuscles: secondary,
      equipment: equip,
      _searchHaystack: `${ex.nameZh || ''} ${ex.nameEn || ''} ${muscleSearchTokens} ${equipSearchTokens}`.toLowerCase()
    };
  }

  getById(id, snapshot = null) {
    const found = this.byId.get(id);
    if (found) return found;
    if (snapshot) {
      return {
        id,
        nameEn: snapshot.nameEn || '',
        nameZh: snapshot.nameZh || null,
        primaryMuscles: snapshot.primaryMuscles || [],
        secondaryMuscles: snapshot.secondaryMuscles || [],
        equipment: snapshot.equipment || [],
        source: 'snapshot'
      };
    }
    return null;
  }

  getAll() {
    // Custom exercises first, then wger exercises (which are already sorted with Chinese-mapped first)
    return [...this.customExercises, ...this.wgerExercises];
  }

  formatEquipment(equipList = []) {
    if (!equipList || !equipList.length) return '徒手';
    return equipList
      .map((e) => this.equipmentLabelsZh[e] || e)
      .join(' / ');
  }

  search({ query = '', muscle = 'all', limit = 120 } = {}) {
    const q = query.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const all = this.getAll();
    const results = [];

    for (let i = 0; i < all.length; i++) {
      const ex = all[i];
      if (muscle && muscle !== 'all') {
        if (!ex.primaryMuscles.includes(muscle)) continue;
      }

      if (terms.length > 0) {
        let matched = true;
        for (let t = 0; t < terms.length; t++) {
          if (!ex._searchHaystack.includes(terms[t])) {
            matched = false;
            break;
          }
        }
        if (!matched) continue;
      }

      // Compute relevance score for crisp search ranking
      let score = 0;
      if (ex.source === 'custom') score += 40;
      if (ex.nameZh) score += 20;
      if (q) {
        const zh = (ex.nameZh || '').toLowerCase();
        const en = (ex.nameEn || '').toLowerCase();
        if (zh === q || en === q) score += 200;
        else if (zh.startsWith(q) || en.startsWith(q)) score += 100;
        else if (zh.includes(q) || en.includes(q)) score += 50;
      }

      results.push({ ex, score });
    }

    if (q) {
      results.sort((a, b) => b.score - a.score || a.ex.nameEn.localeCompare(b.ex.nameEn));
    }

    return results.slice(0, limit).map((r) => r.ex);
  }
}

export const exerciseLibrary = new ExerciseLibrary();
