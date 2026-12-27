import type { Champion } from './types';

export type DamagePref = 'ap' | 'ad';

export function isTankChampion(champ: Champion): boolean {
  return champ.role.includes('坦克') || champ.name === '努努和威朗普';
}

/**
 * 0 = 坦克/无输出定位，1 = AP法系，2 = AD物理（含混伤，按物理装备路线处理）
 */
export function getChampionDmgType(champ: Champion): 0 | 1 | 2 {
  if (isTankChampion(champ)) return 0;
  if (champ.role.includes('魔法')) return 1;
  if (champ.role.includes('物理') || champ.role.includes('混伤')) return 2;
  return 0;
}

export function getChampionDmgPref(champ: Champion): DamagePref | null {
  const t = getChampionDmgType(champ);
  if (t === 1) return 'ap';
  if (t === 2) return 'ad';
  return null;
}

/**
 * 近战输出核心（战士 / 刺客）——用于降低以永恩为首的近战战士被自动推荐为主C的概率
 */
export function isMeleeCarryChampion(champ: Champion): boolean {
  if (isTankChampion(champ)) return false;
  return champ.role.includes('战士') || champ.role.includes('刺客');
}
