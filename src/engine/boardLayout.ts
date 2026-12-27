import { SMEECH, SONA } from '../data/dataset';
import type { Champion, HexCoord, PlacedUnit } from './types';
import {
  getChampionDmgPref,
  isMeleeCarryChampion,
  isTankChampion,
  type DamagePref,
} from './damageUtils';

const FRONTLINE_SLOTS: HexCoord[] = [
  { row: 0, col: 3 },
  { row: 0, col: 2 },
  { row: 0, col: 4 },
  { row: 0, col: 1 },
  { row: 0, col: 5 },
  { row: 0, col: 0 },
  { row: 0, col: 6 },
];

const MELEE_CARRY_SLOTS: HexCoord[] = [
  { row: 0, col: 5 },
  { row: 0, col: 1 },
  { row: 1, col: 5 },
  { row: 1, col: 1 },
  { row: 1, col: 4 },
  { row: 1, col: 2 },
  { row: 1, col: 3 },
];

const MID_SLOTS: HexCoord[] = [
  { row: 2, col: 2 },
  { row: 2, col: 4 },
  { row: 2, col: 3 },
  { row: 2, col: 1 },
  { row: 2, col: 5 },
  { row: 1, col: 0 },
  { row: 1, col: 6 },
];

const BACKLINE_SLOTS: HexCoord[] = [
  { row: 3, col: 6 },
  { row: 3, col: 0 },
  { row: 3, col: 5 },
  { row: 3, col: 1 },
  { row: 3, col: 4 },
  { row: 3, col: 2 },
  { row: 3, col: 3 },
];

function coordKey(c: HexCoord): string {
  return `${c.row},${c.col}`;
}

function claimSlot(preferred: HexCoord[], used: Set<string>): HexCoord {
  for (const s of preferred) {
    const k = coordKey(s);
    if (!used.has(k)) {
      used.add(k);
      return s;
    }
  }
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 7; c++) {
      const k = `${r},${c}`;
      if (!used.has(k)) {
        used.add(k);
        return { row: r, col: c };
      }
    }
  }
  return { row: 0, col: 0 };
}

/**
 * 自动将阵容排布至 4×7 蜂巢六边形棋盘，并指派核心装备打工位
 */
export function autoPositionBoard(
  units: Champion[],
  collabIdSet: ReadonlySet<string>,
  mode: 'collab107' | 'pivot84' = 'collab107',
  pinnedCores?: { carryIds?: string[]; tankIds?: string[] },
  damageFocus?: DamagePref
): PlacedUnit[] {
  void mode;
  const used = new Set<string>();

  const hasSona = units.some((u) => u.id === SONA.id);
  const hasSmeech = units.some((u) => u.id === SMEECH.id);
  const pinnedCarrySet = new Set(pinnedCores?.carryIds || []);
  const pinnedTankSet = new Set(pinnedCores?.tankIds || []);

  // 选出装备持有者（双坦 + 双C）
  const sortedByCostDesc = [...units].sort((a, b) => b.cost - a.cost || b.hp - a.hp);
  const tankPool = sortedByCostDesc.filter(
    (u) => isTankChampion(u) && u.id !== SMEECH.id && u.id !== SONA.id
  );
  const pinnedTanks = tankPool.filter((u) => pinnedTankSet.has(u.id));
  const otherTanks = tankPool.filter((u) => !pinnedTankSet.has(u.id));
  const orderedTanks = [...pinnedTanks, ...otherTanks];

  const mainTankHolder =
    orderedTanks[0] ||
    sortedByCostDesc.find((u) => pinnedTankSet.has(u.id)) ||
    sortedByCostDesc.find((u) => u.isFrontline && u.id !== SMEECH.id) ||
    null;

  // 7人口及以上才标记副坦装（避免前期 4-5 人口标 4 套装备不合理）
  const subTankHolder =
    units.length >= 7
      ? orderedTanks.find((u) => u.id !== mainTankHolder?.id) ||
        sortedByCostDesc.find(
          (u) =>
            pinnedTankSet.has(u.id) &&
            u.id !== mainTankHolder?.id &&
            u.id !== SONA.id &&
            u.id !== SMEECH.id
        ) ||
        null
      : null;

  const tankHolderIds = new Set<string>();
  if (mainTankHolder) tankHolderIds.add(mainTankHolder.id);
  if (subTankHolder) tankHolderIds.add(subTankHolder.id);

  const carryRank = (u: Champion): number => {
    let s = u.cost * 10 + u.hp * 0.001;
    if (pinnedCarrySet.has(u.id)) s += 100;
    const pref = getChampionDmgPref(u);
    if (damageFocus && pref) s += pref === damageFocus ? 6 : -3;
    if (isMeleeCarryChampion(u)) s -= 5;
    return s;
  };
  const nonTankSorted = sortedByCostDesc
    .filter(
      (u) =>
        !tankHolderIds.has(u.id) &&
        !isTankChampion(u) &&
        u.id !== SONA.id &&
        u.id !== SMEECH.id
    )
    .sort((a, b) => carryRank(b) - carryRank(a));

  const orderedCarries = [...nonTankSorted];
  const topCarry = orderedCarries[0] || null;
  const mainCarryHolder = topCarry;
  const mainPref = mainCarryHolder ? getChampionDmgPref(mainCarryHolder) : null;
  const subCarryHolder =
    units.length >= 7
      ? orderedCarries.find((u) => u.id !== mainCarryHolder?.id && pinnedCarrySet.has(u.id)) ||
        orderedCarries.find(
          (u) =>
            u.id !== mainCarryHolder?.id &&
            u.cost >= 4 &&
            mainPref &&
            getChampionDmgPref(u) === mainPref
        ) ||
        orderedCarries.find((u) => u.id !== mainCarryHolder?.id && u.cost >= 4) ||
        orderedCarries.find((u) => u.id !== mainCarryHolder?.id) ||
        null
      : null;

  const sonaHolder = hasSona
    ? SONA
    : orderedCarries.find(
        (u) =>
          !u.isFrontline &&
          (u.role.includes('魔法') || u.role.includes('专家'))
      ) ||
      orderedCarries.find((u) => !u.isFrontline) ||
      null;

  const smeechHolder = hasSmeech
    ? SMEECH
    : orderedCarries.find(
        (u) =>
          u.id !== sonaHolder?.id &&
          (pinnedCarrySet.has(u.id) ||
            u.role.includes('战士') ||
            u.role.includes('刺客') ||
            u.role.includes('物理'))
      ) || null;

  const getItemRole = (u: Champion): PlacedUnit['itemHolderRole'] => {
    if (mainCarryHolder && u.id === mainCarryHolder.id) return 'main_carry';
    if (subCarryHolder && u.id === subCarryHolder.id) return 'sub_carry';
    if (sonaHolder && u.id === sonaHolder.id) return 'sona';
    if (smeechHolder && u.id === smeechHolder.id) return 'smeech';
    if (mainTankHolder && u.id === mainTankHolder.id) return 'main_tank';
    if (subTankHolder && u.id === subTankHolder.id) return 'sub_tank';
    return null;
  };

  // 按优先级落位：主坦 -> 副坦 -> 娑娜 -> 史密奇 -> 其他坦克 -> 战士/刺客 -> 中程 -> 后排
  const priority = (u: Champion): number => {
    if (u.id === mainTankHolder?.id) return 0;
    if (u.id === subTankHolder?.id) return 1;
    if (u.id === SONA.id) return 2;
    if (u.id === SMEECH.id) return 3;
    if (isTankChampion(u)) return 4;
    if (u.isFrontline) return 5;
    if (u.attackRange <= 3) return 6;
    return 7;
  };

  const ordered = [...units].sort((a, b) => priority(a) - priority(b) || b.cost - a.cost);
  const placed: PlacedUnit[] = [];

  for (const unit of ordered) {
    let slot: HexCoord;
    if (unit.id === SONA.id) {
      slot = claimSlot(BACKLINE_SLOTS, used);
    } else if (unit.id === SMEECH.id) {
      slot = claimSlot(MELEE_CARRY_SLOTS, used);
    } else if (unit.id === mainTankHolder?.id || unit.id === subTankHolder?.id || isTankChampion(unit)) {
      slot = claimSlot(FRONTLINE_SLOTS, used);
    } else if (unit.isFrontline) {
      slot = claimSlot([...MELEE_CARRY_SLOTS, ...FRONTLINE_SLOTS], used);
    } else if (unit.attackRange <= 3) {
      slot = claimSlot([...MID_SLOTS, ...BACKLINE_SLOTS], used);
    } else {
      slot = claimSlot([...BACKLINE_SLOTS, ...MID_SLOTS], used);
    }

    placed.push({
      champion: unit,
      coord: slot,
      isCollab: unit.id === SONA.id || collabIdSet.has(unit.id),
      itemHolderRole: getItemRole(unit),
    });
  }

  return placed;
}
