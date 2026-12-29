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
  { key: 'core',       label: '核心',  en: 'Core' },
  { key: 'adductors',  label: '內收肌', en: 'Adductors' },
  { key: 'forearms',   label: '前臂',  en: 'Forearms' },
  { key: 'neck',       label: '頸',    en: 'Neck' }
];

export const HARDEST_AT_TYPES = [
  { key: 'stretched', zh: '拉長位', en: 'Stretched' },
  { key: 'middle', zh: '中段', en: 'Middle' },
  { key: 'shortened', zh: '收縮位', en: 'Shortened' },
  { key: 'even', zh: '全程平均', en: 'Even' },
  { key: 'setup', zh: '視乎擺位', en: 'Setup-dependent' },
  { key: 'machine', zh: '視乎器械', en: 'Machine-dependent' },
  { key: 'varies', zh: '不固定', en: 'Varies' }
];
export const MUSCLE_LENGTH_TYPES = [
  { key: 'lengthened', zh: '拉長', en: 'Lengthened' },
  { key: 'overall', zh: '整體', en: 'Overall' },
  { key: 'shortened', zh: '縮短', en: 'Shortened' }
];
export const MUSCLE_LENGTH_MAP = Object.fromEntries(MUSCLE_LENGTH_TYPES.map((i) => [i.key, i]));
export function getMuscleLengthLabel(ex, lang = getLang()) {
  const item = ex && MUSCLE_LENGTH_MAP[ex.muscle_length];
  return item ? (lang === 'en' ? item.en : item.zh) : '';
}
export const HARDEST_AT_MAP = Object.fromEntries(HARDEST_AT_TYPES.map((i) => [i.key, i]));
export function getHardestAtLabel(ex, lang = getLang()) {
  if (!ex || !ex.hardest_at || ex.hardest_at === 'none') return '';
  const item = HARDEST_AT_MAP[ex.hardest_at];
  if (!item) return '';
  const base = lang === 'en' ? item.en : item.zh;
  if (ex.hardest_at === 'setup' && ex.hardest_at_default && HARDEST_AT_MAP[ex.hardest_at_default]) {
    const d = HARDEST_AT_MAP[ex.hardest_at_default];
    return `${lang === 'en' ? d.en : d.zh} · ${base}`;
  }
  return base;
}
// Weighted set credit per legacy muscle group: detailed weights (1.0/0.5),
// collapsed by max so lats+upper_back never double-counts 'back'.
// hardest_at 'none' (stretch/cardio/isometric) earns no set credit.
// Fallback for custom/snapshot exercises: primary muscles count 1.
const LEGACY_GROUP = { lats:'back', upper_back:'back', lower_back:'back', front_delt:'shoulders', side_delt:'shoulders', rear_delt:'shoulders', chest_upper:'chest', chest_mid_lower:'chest' };
export function getMuscleGroupWeights(ex) {
  if (!ex) return {};
  if (ex.hardest_at === 'none') return {};
  const out = {};
  const weights = ex.muscle_weights && Object.keys(ex.muscle_weights).length ? ex.muscle_weights : null;
  if (weights) {
    for (const [k, w] of Object.entries(weights)) {
      const g = LEGACY_GROUP[k] || k;
      out[g] = Math.max(out[g] || 0, Number(w) || 0);
    }
    return out;
  }
  for (const m of ex.primaryMuscles || []) out[m] = 1;
  return out;
}

// Shoulder stimulus credits are split by delt head. A credit of 1.0 is
// direct work for that head; 0.5 is indirect work from a compound movement.
// Credits are an accounting convention, not literal performed sets, and
// must not be summed across delt heads or muscle groups.
export function getDeltCreditWeights(ex) {
  if (!ex || ex.hardest_at === 'none') return {};
  const out = {};
  const detailed = ex.muscle_weights || {};
  const map = { front_delt: 'front_delt', side_delt: 'side_delt', rear_delt: 'rear_delt' };
  for (const [key, creditKey] of Object.entries(map)) {
    const weight = Number(detailed[key]) || 0;
    if (weight > 0) out[creditKey] = Math.max(out[creditKey] || 0, weight);
  }
  if (Object.keys(out).length) return out;

  const headKey = { front: 'front_delt', mid: 'side_delt', rear: 'rear_delt' }[ex.delt_head];
  if ((ex.primaryMuscles || []).includes('shoulders')) {
    out[headKey || 'delt_unclassified'] = 1;
  } else if ((ex.secondaryMuscles || []).includes('shoulders')) {
    out[headKey || 'delt_unclassified'] = 0.5;
  }
  return out;
}


// Canonical volume credits shared by App, website backend and weekly report.
// Parent rows and overlapping subregions are both returned; subregions are
// "of which" values and must never be summed into the parent.
export function getCanonicalCredits(ex) {
  if (!ex || ex.hardest_at === 'none') return {};
  const raw = ex.muscle_weights && Object.keys(ex.muscle_weights).length ? ex.muscle_weights : null;
  const out = {};
  const put = (key, value) => {
    const v = Number(value) || 0;
    if (v > 0) out[key] = Math.max(out[key] || 0, v);
  };
  if (raw) {
    for (const [key, value] of Object.entries(raw)) {
      if (key === 'upper_back') put('mid_upper_back', value);
      else put(key, value);
    }
    // Chest parent/subregions.
    const chestParent = Math.max(out.chest || 0, out.chest_upper || 0, out.chest_mid_lower || 0);
    if (chestParent > 0) {
      out.chest = chestParent;
      if (!out.chest_upper && !out.chest_mid_lower) {
        out.chest_upper = 0.5;
        out.chest_mid_lower = chestParent;
      } else if (out.chest_upper === 1 && !out.chest_mid_lower) {
        out.chest_mid_lower = 0.5;
      } else if (out.chest_mid_lower === 1 && !out.chest_upper) {
        out.chest_upper = 0;
        delete out.chest_upper;
      }
    }
    // Back parent is explicit for face pull/reverse fly/deadlift/shrug;
    // otherwise it follows the strongest lats/mid-upper stimulus.
    if (raw.back === undefined) {
      const backParent = Math.max(out.lats || 0, out.mid_upper_back || 0);
      if (backParent > 0) out.back = backParent;
    } else if ((Number(raw.back) || 0) === 0) {
      delete out.back;
    }
    if (out.lats === 0) delete out.lats;
    return out;
  }
  for (const muscle of ex.primaryMuscles || []) {
    if (muscle === 'shoulders') {
      const head = { front: 'front_delt', mid: 'side_delt', rear: 'rear_delt' }[ex.delt_head];
      put(head || 'delt_unclassified', 1);
    } else if (muscle === 'back') {
      put('back', 1); put('lats', 0.5); put('mid_upper_back', 0.5);
    } else if (muscle === 'chest') {
      put('chest', 1); put('chest_upper', 0.5); put('chest_mid_lower', 1);
    } else put(muscle, 1);
  }
  for (const muscle of ex.secondaryMuscles || []) {
    if (muscle === 'shoulders') {
      const head = { front: 'front_delt', mid: 'side_delt', rear: 'rear_delt' }[ex.delt_head];
      put(head || 'delt_unclassified', 0.5);
    } else if (!out[muscle]) put(muscle, 0.5);
  }
  return out;
}

export function isHamstringKneeFlexion(ex) {
  if (!ex) return false;
  const pattern = String(ex.movement_pattern || '');
  const name = `${ex.nameZh || ''} ${ex.nameEn || ''}`;
  return pattern.includes('膝屈曲') || /leg curl|腿彎舉|nordic|glute[- ]ham/i.test(name);
}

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
        delt_head: DELT_HEAD_MAP[snapshot.delt_head] ? snapshot.delt_head : null,
        muscle_weights: snapshot.muscle_weights && typeof snapshot.muscle_weights === 'object' ? { ...snapshot.muscle_weights } : {},
        muscle_length: snapshot.muscle_length || null,
        hardest_at: snapshot.hardest_at || null,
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

  search({ query = '', muscle = 'all', deltHead = 'all', chestRegion = 'all', tension = 'all', profile = 'all', hardestAt = 'all', muscleLength = 'all', usageScores = null, limit = 120 } = {}) {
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
      if (hardestAt && hardestAt !== 'all') {
        const effective = ex.hardest_at === 'setup' ? ex.hardest_at_default : ex.hardest_at;
        if (ex.hardest_at !== hardestAt && effective !== hardestAt) continue;
      }

      if (muscleLength && muscleLength !== 'all') {
        if (ex.muscle_length !== muscleLength) continue;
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

      let score = (ex.popularity || 0);
      if (usageScores && usageScores[ex.id]) score += usageScores[ex.id];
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

    if (true) {
      results.sort((a, b) => b.score - a.score || a.ex.nameEn.localeCompare(b.ex.nameEn));
    }

    return results.slice(0, limit).map((r) => r.ex);
  }
}

export const exerciseLibrary = new ExerciseLibrary();
