import { CHAMPION_BY_ID, SONA, TRAIT_BY_NAME } from './dataset';
import type { EmblemMap, StageKey } from '../engine/types';

export const PLANNER_STORAGE_KEY = 'tft_s19_planner_state_v1';

export interface PersistedPlannerState {
  selectedCollabIds: string[];
  emblems: EmblemMap;
  excludeHardUnlocks: boolean;
  inspirationCount: number;
  pivotCarryId: string | null;
  coreCarryIds: string[];
  coreTankIds: string[];
  activeStageKey: StageKey;
  activeVariantIndex: number;
  activeView: 'planner' | 'rankings';
  useMetaStrength: boolean;
}

const STAGE_KEYS: StageKey[] = [
  'early',
  'mid',
  'lv8',
  'lv9_unlock',
  'lv9_smeech',
  'lv10_cap',
];

function asValidChampionId(value: unknown): value is string {
  return typeof value === 'string' && CHAMPION_BY_ID.has(value);
}

function sanitizeIdList(value: unknown, max: number, excludeSona = false): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!asValidChampionId(item) || seen.has(item)) continue;
    if (excludeSona && item === SONA.id) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

function sanitizeEmblems(value: unknown): EmblemMap | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const out: EmblemMap = {};
  for (const [name, qty] of Object.entries(value as Record<string, unknown>)) {
    if (!TRAIT_BY_NAME.has(name)) continue;
    const n = Number(qty);
    if (!Number.isFinite(n) || n <= 0) continue;
    out[name] = Math.max(0, Math.min(3, Math.round(n)));
  }
  return out;
}

/**
 * 纯解析函数：把 localStorage 中的原始字符串清洗为合法的规划状态片段
 * 任何非法字段都会被丢弃并回退到默认值，避免旧缓存破坏页面
 */
export function parsePersistedPlannerState(
  raw: string | null
): Partial<PersistedPlannerState> {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const obj = parsed as Record<string, unknown>;
  const out: Partial<PersistedPlannerState> = {};

  const collabIds = sanitizeIdList(obj.selectedCollabIds, 6, true);
  if (collabIds !== undefined) out.selectedCollabIds = collabIds;

  const emblems = sanitizeEmblems(obj.emblems);
  if (emblems !== undefined) out.emblems = emblems;

  if (typeof obj.excludeHardUnlocks === 'boolean') {
    out.excludeHardUnlocks = obj.excludeHardUnlocks;
  }
  if (typeof obj.useMetaStrength === 'boolean') {
    out.useMetaStrength = obj.useMetaStrength;
  }
  if (typeof obj.inspirationCount === 'number' && Number.isFinite(obj.inspirationCount)) {
    out.inspirationCount = Math.max(0, Math.min(40, Math.round(obj.inspirationCount)));
  }
  if (obj.pivotCarryId === null) {
    out.pivotCarryId = null;
  } else if (asValidChampionId(obj.pivotCarryId)) {
    out.pivotCarryId = obj.pivotCarryId;
  }

  const carryIds = sanitizeIdList(obj.coreCarryIds, 2);
  if (carryIds !== undefined) out.coreCarryIds = carryIds;
  const tankIds = sanitizeIdList(obj.coreTankIds, 2);
  if (tankIds !== undefined) out.coreTankIds = tankIds;

  if (typeof obj.activeStageKey === 'string' && STAGE_KEYS.includes(obj.activeStageKey as StageKey)) {
    out.activeStageKey = obj.activeStageKey as StageKey;
  }
  if (
    typeof obj.activeVariantIndex === 'number' &&
    Number.isFinite(obj.activeVariantIndex) &&
    obj.activeVariantIndex >= 0
  ) {
    out.activeVariantIndex = Math.floor(obj.activeVariantIndex);
  }
  if (obj.activeView === 'planner' || obj.activeView === 'rankings') {
    out.activeView = obj.activeView;
  }

  return out;
}

export function loadPersistedPlannerState(): Partial<PersistedPlannerState> {
  if (typeof window === 'undefined') return {};
  try {
    return parsePersistedPlannerState(window.localStorage.getItem(PLANNER_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function savePersistedPlannerState(state: PersistedPlannerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}
