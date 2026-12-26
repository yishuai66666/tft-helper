export interface Champion {
  id: string;
  chessId: string;
  name: string;
  enName: string;
  cost: number;
  traits: string[];
  role: string;
  isFrontline: boolean;
  attackRange: number;
  hp: number;
  attack: number;
  armor: number;
  mr: number;
  mana: number;
  startMana: number;
  attackSpeed: number;
  skillName: string;
  skillDesc: string;
  avatarUrl: string;
  skillIconUrl: string;
  recommendedItems: string[];
}

export interface Trait {
  id: string;
  name: string;
  type: 'origin' | 'class';
  breakpoints: number[];
  isUnique: boolean;
  iconUrl: string;
  desc: string;
}

export interface CoreItem {
  id: string;
  name: string;
  iconUrl: string;
  desc: string;
}

export interface S19Dataset {
  version: string;
  season: string;
  updatedAt: string;
  champions: Champion[];
  traits: Trait[];
  items: CoreItem[];
}

export type UnlockDifficulty = 'easy' | 'medium' | 'hard' | 'target';

export interface UnlockCondition {
  name: string;
  condition: string;
  minLevel: number;
  difficulty: UnlockDifficulty;
  slots?: number;
}

export type EmblemMap = Record<string, number>;

export interface TraitStatus {
  name: string;
  trait: Trait;
  count: number;
  effectiveCount: number;
  emblemCount: number;
  active: boolean;
  currentBreakpoint: number;
  nextBreakpoint: number | null;
  tier: 'inactive' | 'bronze' | 'silver' | 'gold' | 'prismatic' | 'unique';
  isUnique: boolean;
  isCollab: boolean;
}

export interface SonaProducerSuggestion {
  traitName: string;
  currentCount: number;
  newCount: number;
  effect: 'activate' | 'upgrade' | 'aura';
  fromBreakpoint: number;
  toBreakpoint: number;
  reason: string;
  isTopPick: boolean;
  addsJazzTrait: boolean;
}

export interface BoardEvaluation {
  traits: TraitStatus[];
  activeNonUniqueCount: number;
  activeUniqueCount: number;
  totalActiveCount: number;
  jazzActive: boolean;
  jazzBreakpoint: number;
  jazzBonusPct: number;
  collabCount: number;
  collabBreakpoint: number;
  inspirationsPerRound: number;
  frontlineCount: number;
  backlineCount: number;
  totalCost: number;
  smeechUnlockReady: boolean;
  sonaProducerSuggestions: SonaProducerSuggestion[];
}

export interface HexCoord {
  row: number; // 0 = top enemy-side frontline, 3 = bottom backline
  col: number; // 0..6
}

export interface PlacedUnit {
  champion: Champion;
  coord: HexCoord;
  isCollab: boolean;
  itemHolderRole?:
    | 'sona'
    | 'smeech'
    | 'tank'
    | 'main_tank'
    | 'sub_tank'
    | 'main_carry'
    | 'sub_carry'
    | null;
}

export interface CompCoreSummary {
  tanks: string[];
  carries: string[];
  coreCarries: Champion[];
  coreTanks: Champion[];
  coreBuffedTraits: string[];
  damageFocus: 'AP法系' | 'AD物理' | '双核混伤';
  fourCostCount: number;
  fiveCostCount: number;
}

export interface BoardDiff {
  added: Champion[];
  removed: Champion[];
  kept: Champion[];
}

export interface BenchKeepItem {
  champion: Champion;
  tag: string;
  reason: string;
  priority: 'must' | 'good';
}

export interface FlexAlternativeUnit {
  champion: Champion;
  matchedTraits: string[];
}

export interface FlexAlternativeGroup {
  roleLabel: string;
  hint: string;
  champions: Champion[];
  units?: FlexAlternativeUnit[];
}

export interface RollAdvice {
  verdict: 'no_roll' | 'light_roll' | 'stabilize_roll' | 'cap_or_allin';
  verdictLabel: string;
  targetGold: string;
  whenToRoll: string[];
  whenToHold: string[];
}

export interface StageVariant {
  key: string;
  label: string;
  level: number;
  badge?: string;
  description: string;
  units: Champion[];
  placedUnits: PlacedUnit[];
  evaluation: BoardEvaluation;
  diffFromPrev: BoardDiff;
  goldCostDelta?: number;
  benchPrepUnits?: Champion[];
  temporaryUnlockUnits?: Champion[];
  keepOnBench: BenchKeepItem[];
  flexAlternatives: FlexAlternativeGroup[];
  rollAdvice: RollAdvice;
  coachingTips: string[];
  economyTip: string;
  unlockWarning?: string[];
  coreSummary?: CompCoreSummary;
  score: number;
}

export type StageKey =
  | 'early'
  | 'mid'
  | 'lv8'
  | 'lv9_unlock'
  | 'lv9_smeech'
  | 'lv10_cap';

export interface StagePlan {
  key: StageKey;
  title: string;
  shortTitle: string;
  roundHint: string;
  targetLevel: number;
  subtitle: string;
  variants: StageVariant[];
}

export interface CollabDiagnosis {
  selectedCount: number;
  costDistribution: Record<number, number>;
  lowCostCount: number; // 1-2 cost
  midCostCount: number; // 3 cost
  highCostCount: number; // 4-5 cost
  frontlineCount: number;
  backlineCount: number;
  earliestCollab3: string;
  canHitCollab5Early: boolean;
  sharedTraits: { name: string; count: number }[];
  unlockableInPool: { champion: Champion; condition: UnlockCondition }[];
  paceRating: 'smooth' | 'standard' | 'greedy';
  paceLabel: string;
  summary: string;
  tips: string[];
}

export interface MatchPlan {
  diagnosis: CollabDiagnosis;
  stages: StagePlan[];
  computeMs: number;
}

export interface OptimizerOptions {
  emblems: EmblemMap;
  excludeHardUnlocks: boolean;
  inspirationCount: number;
  pivotCarryId?: string | null;
  coreCarryIds?: string[];
  coreTankIds?: string[];
  useMetaStrength?: boolean;
  metaStats?: MetaStatsSnapshot;
}

export type MetaTier = 'S' | 'A' | 'B' | 'C';

export interface MetaTraitStat {
  traitApi: string;
  traitName: string;
  breakpoint: number;
  avgPlace: number;
  smoothedAvg: number;
  top4Rate: number;
  winRate: number;
  games: number;
  tier: MetaTier;
  strengthScore: number;
}

export interface MetaUnitStat {
  unitId: string;
  name: string;
  cost: number;
  avgPlace: number;
  smoothedAvg: number;
  top4Rate: number;
  winRate: number;
  games: number;
  tier: MetaTier;
  strengthScore: number;
  bisItems: string[];
}

export interface MetaCompRanking {
  id: string;
  name: string;
  tier: MetaTier;
  avgPlace: number;
  smoothedAvg: number;
  top4Rate: number;
  winRate: number;
  pickRate: number;
  games: number;
  levelling: string;
  unitIds: string[];
  traits: { name: string; count: number }[];
  coreCarryIds: string[];
  coreTankIds: string[];
  builds: { unitId: string; items: string[]; avgPlace: number }[];
}

export interface MetaLookupMaps {
  traitApiToMeta: Record<string, { name: string; breakpoints: number[] }>;
  itemApiToName: Record<string, string>;
}

export interface MetaStatsSnapshot {
  updatedAt: string;
  season: string;
  patch: string;
  source: string;
  totalSampleGames: number;
  lookups: MetaLookupMaps;
  traitStats: MetaTraitStat[];
  unitStats: MetaUnitStat[];
  compRankings: MetaCompRanking[];
}
