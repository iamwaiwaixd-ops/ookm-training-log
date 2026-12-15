/**
 * Exercise Library Module
 * Loads bundled offline wger exercise dataset + user's custom exercises.
 * Provides fast bilingual (Traditional Chinese + English) search, deduplicated tags,
 * and language-aware display names.
 */

import { getLang, t } from './i18n.js';
import { getMuscleSimId } from './muscle-sim-map.js';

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

const EQUIP_EN_MAP = {
  'none (bodyweight exercise)': 'Bodyweight',
  '自訂': 'Custom',
  '槓鈴': 'Barbell',
  '啞鈴': 'Dumbbell',
  '機械': 'Machine',
  '滑輪機': 'Cable machine',
  '徒手': 'Bodyweight',
  '壺鈴': 'Kettlebell'
};

export const TENSION_TYPES = [
  { key: 'lengthened', i18nKey: 'tensionLengthened', zh: '拉長位', en: 'Lengthened' },
  { key: 'mid',        i18nKey: 'tensionMid',        zh: '整體位', en: 'Overall' },
  { key: 'shortened',  i18nKey: 'tensionShortened',  zh: '縮短位', en: 'Shortened' }
];

export const TENSION_MAP = Object.fromEntries(TENSION_TYPES.map((item) => [item.key, item]));

export const RESISTANCE_PROFILES = [
  { key: 'descending',   i18nKey: 'profileDescending',   zh: '下降型', en: 'Descending' },
  { key: 'overall',      i18nKey: 'profileOverall',      zh: '整體型', en: 'Overall' },
  { key: 'ascending',    i18nKey: 'profileAscending',    zh: '上升型', en: 'Ascending' },
  { key: 'unclassified', i18nKey: 'profileUnclassified', zh: '未分類', en: 'Unclassified' }
];

export const RESISTANCE_PROFILE_MAP = Object.fromEntries(RESISTANCE_PROFILES.map((item) => [item.key, item]));

export const DELT_HEADS = [
  { key: 'front', i18nKey: 'deltFront', zh: '前三角', en: 'Front Delt' },
  { key: 'mid',   i18nKey: 'deltMid',   zh: '中三角', en: 'Side Delt' },
  { key: 'rear',  i18nKey: 'deltRear',  zh: '後三角', en: 'Rear Delt' }
];

export const DELT_HEAD_MAP = Object.fromEntries(DELT_HEADS.map((item) => [item.key, item]));

export function getDeltHeadLabel(key) {
  const item = DELT_HEAD_MAP[key];
  return item ? t(item.i18nKey) : '';
}

export const CHEST_REGIONS = [
  { key: 'upper', i18nKey: 'chestUpper', zh: '上胸', en: 'Upper Chest' },
  { key: 'mid',   i18nKey: 'chestMid',   zh: '中胸', en: 'Mid Chest' },
  { key: 'lower', i18nKey: 'chestLower', zh: '下胸', en: 'Lower Chest' }
];

export const CHEST_REGION_MAP = Object.fromEntries(CHEST_REGIONS.map((item) => [item.key, item]));

export function getChestRegionLabel(key) {
  const item = CHEST_REGION_MAP[key];
  return item ? t(item.i18nKey) : '';
}

export function getTensionLabel(key) {
  const item = TENSION_MAP[key];
  return item ? t(item.i18nKey) : t('tensionUnclassified');
}

export function getResistanceProfileLabel(key) {
  const item = RESISTANCE_PROFILE_MAP[key];
  return item ? t(item.i18nKey) : t('profileUnclassified');
}

export function getMuscleLabel(key, lang = getLang()) {
  const m = MUSCLE_MAP[key];
  if (!m) return key;
  return lang === 'en' ? m.en : m.label;
}

export function getExerciseDisplayName(ex, lang = getLang()) {
  if (!ex) return t('unknownExercise');
  if (lang === 'en') {
    return ex.nameEn || ex.nameZh || t('unknownExercise');
  }
  return ex.nameZh || ex.nameEn || t('unknownExercise');
}

export function getExerciseSecondaryName(ex, lang = getLang()) {
  if (!ex) return '';
  if (lang === 'en') {
    return (ex.nameZh && ex.nameEn && ex.nameZh !== ex.nameEn) ? ex.nameZh : '';
  }
  return (ex.nameZh && ex.nameEn && ex.nameZh !== ex.nameEn) ? ex.nameEn : '';
}

export function getExerciseAliases(ex, lang = getLang()) {
  if (!ex) return [];
  const primary = lang === 'en'
    ? [...(ex.aliasesEn || []), ...(ex.aliasesZh || []), ...(ex.aliases || [])]
    : [...(ex.aliasesZh || []), ...(ex.aliasesEn || []), ...(ex.aliases || [])];
  const display = getExerciseDisplayName(ex, lang);
  const secondary = getExerciseSecondaryName(ex, lang);
  return dedupeArray(primary).filter((name) => name !== display && name !== secondary);
}

function dedupeArray(arr) {
  return Array.from(new Set((Array.isArray(arr) ? arr : []).filter(Boolean)));
}

function normalizeSearchCompact(str) {
  return String(str || '').toLowerCase().replace(/[\s\-_/]+/g, '');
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
        throw new Error('Failed to load local exercise library');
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
    const primary = dedupeArray(ex.primaryMuscles);
    const primarySet = new Set(primary);
    const secondary = dedupeArray(ex.secondaryMuscles).filter((k) => !primarySet.has(k));
    const equip = dedupeArray(ex.equipment);
    const aliasesZh = dedupeArray(ex.aliasesZh);
    const aliasesEn = dedupeArray(ex.aliasesEn);
    const aliases = dedupeArray([...(ex.aliases || []), ...aliasesZh, ...aliasesEn]);
    const searchKeywords = dedupeArray(ex.searchKeywords);

    const aliasSearchTokens = [...aliases, ...searchKeywords].join(' ');
    const muscleSearchTokens = [...primary, ...secondary]
      .map((k) => `${MUSCLE_MAP[k]?.label || k} ${MUSCLE_MAP[k]?.en || ''}`)
      .join(' ');
    const equipSearchTokens = equip
      .map((e) => `${e} ${this.equipmentLabelsZh[e] || ''} ${EQUIP_EN_MAP[e] || ''}`)
      .join(' ');
    const tensionKey = TENSION_MAP[ex.lengthened_tension] ? ex.lengthened_tension : null;
    const tensionSearchTokens = tensionKey
      ? `${tensionKey} ${TENSION_MAP[tensionKey].zh} ${TENSION_MAP[tensionKey].en}`
      : '';
    const profileKey = RESISTANCE_PROFILE_MAP[ex.resistance_profile] ? ex.resistance_profile : 'unclassified';
    const profileSearchTokens = `${profileKey} ${RESISTANCE_PROFILE_MAP[profileKey].zh} ${RESISTANCE_PROFILE_MAP[profileKey].en}`;
    const deltKey = DELT_HEAD_MAP[ex.delt_head]
      ? ex.delt_head
      : (ex.delt_head === 'unclassified' ? 'unclassified' : null);
    const deltSearchTokens = DELT_HEAD_MAP[deltKey]
      ? `${deltKey} ${DELT_HEAD_MAP[deltKey].zh} ${DELT_HEAD_MAP[deltKey].en} mid delt`
      : '';
    const chestKey = CHEST_REGION_MAP[ex.chest_region]
      ? ex.chest_region
      : (ex.chest_region === 'unclassified' ? 'unclassified' : null);
    const chestSearchTokens = CHEST_REGION_MAP[chestKey]
      ? `${chestKey} ${CHEST_REGION_MAP[chestKey].zh} ${CHEST_REGION_MAP[chestKey].en}`
      : '';

    const rawHaystack = `${ex.nameZh || ''} ${ex.nameEn || ''} ${aliasSearchTokens} ${muscleSearchTokens} ${equipSearchTokens} ${tensionSearchTokens} ${profileSearchTokens} ${deltSearchTokens} ${chestSearchTokens}`.toLowerCase();
    const spacedHaystack = rawHaystack.replace(/[-_/]+/g, ' ');
    const searchHaystack = spacedHaystack === rawHaystack ? rawHaystack : `${rawHaystack} ${spacedHaystack}`;
    const compactHaystack = normalizeSearchCompact(`${ex.nameZh || ''} ${ex.nameEn || ''} ${aliasSearchTokens}`);

    return {
      ...ex,
      muscle_sim_id: ex.muscle_sim_id || getMuscleSimId(ex.id),
      lengthened_tension: tensionKey,
      resistance_profile: profileKey,
      delt_head: deltKey,
      chest_region: chestKey,
      primaryMuscles: primary,
      secondaryMuscles: secondary,
      equipment: equip,
      aliasesZh,
      aliasesEn,
      aliases,
      searchKeywords,
      _aliasesLower: aliases.map((a) => a.toLowerCase()),
      _keywordsLower: searchKeywords.map((k) => k.toLowerCase()),
      _searchHaystack: searchHaystack,
      _compactHaystack: compactHaystack
    };
  }

  getById(id, snapshot = null) {
    const found = this.byId.get(id);
    if (found) return found;
    if (snapshot) {
      const primary = dedupeArray(snapshot.primaryMuscles);
      const primarySet = new Set(primary);
      const secondary = dedupeArray(snapshot.secondaryMuscles).filter((k) => !primarySet.has(k));
      return {
        id,
        muscle_sim_id: getMuscleSimId(id),
        nameEn: snapshot.nameEn || '',
        nameZh: snapshot.nameZh || null,
        primaryMuscles: primary,
        secondaryMuscles: secondary,
        equipment: dedupeArray(snapshot.equipment),
        source: 'snapshot'
      };
    }
    return null;
  }

  getAll() {
    return [...this.customExercises, ...this.wgerExercises];
  }

  formatEquipment(equipList = [], lang = getLang()) {
    const clean = dedupeArray(equipList);
    if (!clean.length) return t('bodyweight');
    const labels = clean.map((e) => {
      if (lang === 'en') return EQUIP_EN_MAP[e] || e;
      return this.equipmentLabelsZh[e] || e;
    });
    return dedupeArray(labels).join(' / ');
  }

  search({ query = '', muscle = 'all', deltHead = 'all', chestRegion = 'all', tension = 'all', profile = 'all', limit = 120 } = {}) {
    const q = query.trim().toLowerCase();
    const qCompact = normalizeSearchCompact(q);
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const all = this.getAll();
    const results = [];
    const lang = getLang();

    for (let i = 0; i < all.length; i++) {
      const ex = all[i];
      if (muscle && muscle !== 'all') {
        if (muscle === 'shoulders') {
          if (deltHead && deltHead !== 'all') {
            if (ex.delt_head !== deltHead) continue;
          } else {
            if (!ex.primaryMuscles.includes('shoulders') && !ex.delt_head) continue;
          }
        } else if (muscle === 'chest') {
          if (!ex.primaryMuscles.includes('chest')) continue;
          if (chestRegion && chestRegion !== 'all') {
            if (ex.chest_region !== chestRegion) continue;
          }
        } else {
          if (!ex.primaryMuscles.includes(muscle)) continue;
        }
      }
      if (tension && tension !== 'all') {
        if (ex.lengthened_tension !== tension) continue;
      }
      if (profile && profile !== 'all') {
        if ((ex.resistance_profile || 'unclassified') !== profile) continue;
      }

      if (terms.length > 0) {
        let matched = true;
        for (let tIdx = 0; tIdx < terms.length; tIdx++) {
          const term = terms[tIdx];
          const termCompact = normalizeSearchCompact(term);
          if (!ex._searchHaystack.includes(term) && (!termCompact || !ex._compactHaystack.includes(termCompact))) {
            matched = false;
            break;
          }
        }
        if (!matched) continue;
      }

      let score = 0;
      if (ex.source === 'custom') score += 40;
      if (lang === 'zh-Hant' && ex.nameZh) score += 20;
      if (q) {
        const zh = (ex.nameZh || '').toLowerCase();
        const en = (ex.nameEn || '').toLowerCase();
        const aliasList = ex._aliasesLower || [];
        const kwList = ex._keywordsLower || [];
        const exactAlias = aliasList.some((a) => a === q || (qCompact && normalizeSearchCompact(a) === qCompact));
        const prefixAlias = aliasList.some((a) => a.startsWith(q) || (qCompact && normalizeSearchCompact(a).startsWith(qCompact)));
        const containsAlias = aliasList.some((a) => a.includes(q) || (qCompact && normalizeSearchCompact(a).includes(qCompact)));
        const exactKw = kwList.some((k) => k === q || (qCompact && normalizeSearchCompact(k) === qCompact));
        const containsKw = kwList.some((k) => k.includes(q) || (qCompact && normalizeSearchCompact(k).includes(qCompact)));

        if (zh === q || en === q || exactAlias) score += 200;
        else if (zh.startsWith(q) || en.startsWith(q) || prefixAlias || exactKw) score += 100;
        else if (zh.includes(q) || en.includes(q) || containsAlias || containsKw) score += 50;
      }

      results.push({ ex, score });
    }

    if (q || lang === 'en') {
      results.sort((a, b) => b.score - a.score || a.ex.nameEn.localeCompare(b.ex.nameEn));
    }

    return results.slice(0, limit).map((r) => r.ex);
  }
}

export const exerciseLibrary = new ExerciseLibrary();
