import rawData from './s19Data.json';
import type { Champion, CoreItem, S19Dataset, Trait } from '../engine/types';

export const S19_DATA = rawData as S19Dataset;

export const CHAMPIONS: Champion[] = S19_DATA.champions;
export const TRAITS: Trait[] = S19_DATA.traits;
export const CORE_ITEMS: CoreItem[] = S19_DATA.items;

export const CHAMPION_BY_ID: Map<string, Champion> = new Map(
  CHAMPIONS.map((c) => [c.id, c])
);

export const CHAMPION_BY_NAME: Map<string, Champion> = new Map(
  CHAMPIONS.map((c) => [c.name, c])
);

export const TRAIT_BY_NAME: Map<string, Trait> = new Map(
  TRAITS.map((t) => [t.name, t])
);

export const ITEM_BY_NAME: Map<string, CoreItem> = new Map(
  CORE_ITEMS.map((i) => [i.name, i])
);

export const NON_UNIQUE_TRAITS: Trait[] = TRAITS.filter((t) => !t.isUnique);
export const UNIQUE_TRAITS: Trait[] = TRAITS.filter((t) => t.isUnique);

export const SMEECH = CHAMPION_BY_NAME.get('史密奇')!;
export const SONA = CHAMPION_BY_NAME.get('娑娜')!;
export const BARON = CHAMPION_BY_NAME.get('纳什男爵')!;

export const PLAYABLE_COLLAB_CANDIDATES: Champion[] = CHAMPIONS.filter(
  (c) => c.cost >= 1 && c.cost <= 5
);
