import {
  AlertTriangle,
  ArrowRight,
  LayoutGrid,
  Minus,
  Plus,
  Shield,
  ShieldHalf,
  Sparkles,
  Sword,
  Swords,
} from 'lucide-react';
import type { Champion, PlacedUnit, StageVariant } from '../engine/types';
import { getCostBgClass, getCostBorderClass } from './uiUtils';

interface UnitRosterProps {
  variant: StageVariant;
  placedUnits: PlacedUnit[];
  frontlineCount: number;
  backlineCount: number;
  totalCost: number;
  showBoard: boolean;
  onToggleBoard: () => void;
}

type RoleBadgeKind = 'main_carry' | 'sub_carry' | 'main_tank' | 'sub_tank';

const ROLE_ICON_CONFIG: Record<
  RoleBadgeKind,
  { title: string; cls: string; Icon: typeof Swords }
> = {
  main_carry: {
    title: '主C',
    cls: 'bg-fuchsia-500 text-white ring-1 ring-fuchsia-200/90',
    Icon: Swords,
  },
  sub_carry: {
    title: '副C',
    cls: 'bg-sky-500 text-slate-950 ring-1 ring-sky-200/90',
    Icon: Sword,
  },
  main_tank: {
    title: '主坦',
    cls: 'bg-amber-400 text-slate-950 ring-1 ring-amber-100/90',
    Icon: Shield,
  },
  sub_tank: {
    title: '副坦',
    cls: 'bg-orange-500 text-white ring-1 ring-orange-200/90',
    Icon: ShieldHalf,
  },
};

function UnitCard({
  champ,
  roles,
  isNew,
  isCollab,
}: {
  champ: Champion;
  roles: RoleBadgeKind[];
  isNew: boolean;
  isCollab: boolean;
}) {
  return (
    <div
      className={`relative flex flex-col items-center gap-1.5 rounded-xl border bg-[#0B111E] px-2 pb-2.5 pt-4 lg:gap-1 lg:px-1 lg:pb-1.5 lg:pt-2 ${
        isNew ? 'border-emerald-400/80 shadow-[0_0_14px_rgba(52,211,153,0.25)]' : 'border-slate-800'
      }`}
    >
      {isNew && (
        <span className="absolute -top-2.5 left-1.5 z-10 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[20px] font-extrabold leading-none text-slate-950 lg:-top-1.5 lg:left-1 lg:px-1.5 lg:py-0 lg:text-[11px] lg:leading-4">
          新
        </span>
      )}
      <div className="relative">
        <img
          src={champ.avatarUrl}
          alt={champ.name}
          loading="lazy"
          className={`h-24 w-24 rounded-xl border-2 object-cover lg:h-16 lg:w-16 lg:rounded-lg ${getCostBorderClass(
            champ.cost
          )}`}
        />
        {roles.length > 0 ? (
          <div className="absolute -top-2 -right-2 flex items-center gap-0.5 lg:-top-1.5 lg:-right-1.5">
            {roles.map((role) => {
              const { title, cls, Icon } = ROLE_ICON_CONFIG[role];
              return (
                <span
                  key={role}
                  title={title}
                  aria-label={title}
                  className={`flex h-8 w-8 items-center justify-center rounded-full shadow lg:h-5 lg:w-5 ${cls}`}
                >
                  <Icon className="h-5 w-5 lg:h-3 lg:w-3" />
                </span>
              );
            })}
          </div>
        ) : (
          isCollab && (
            <span
              title="合奏"
              aria-label="合奏"
              className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-pink-500 text-white shadow ring-1 ring-pink-200/90 lg:-top-1.5 lg:-right-1.5 lg:h-5 lg:w-5"
            >
              <Sparkles className="h-5 w-5 lg:h-3 lg:w-3" />
            </span>
          )
        )}
        {roles.length > 0 && isCollab && (
          <span
            title="合奏"
            aria-label="合奏"
            className="absolute -bottom-1.5 -left-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-pink-500 text-white shadow ring-1 ring-pink-200/90 lg:-bottom-1 lg:-left-1 lg:h-5 lg:w-5"
          >
            <Sparkles className="h-5 w-5 lg:h-3 lg:w-3" />
          </span>
        )}
        <span
          className={`absolute -bottom-1.5 -right-1.5 rounded-md px-2 py-0.5 text-[22px] font-bold leading-none lg:-bottom-1 lg:-right-1 lg:rounded lg:px-1 lg:py-0 lg:text-[11px] lg:leading-4 ${getCostBgClass(
            champ.cost
          )}`}
        >
          {champ.cost}
        </span>
      </div>
      <div className="mt-1 w-full truncate text-center text-[28px] font-bold leading-snug text-white lg:mt-0.5 lg:text-[13px]">
        {champ.name}
      </div>
    </div>
  );
}

export function UnitRoster({
  variant,
  placedUnits,
  frontlineCount,
  backlineCount,
  totalCost,
  showBoard,
  onToggleBoard,
}: UnitRosterProps) {
  const cs = variant.coreSummary;
  const addedIds = new Set(variant.diffFromPrev.added.map((c) => c.id));
  const carryIdx = (id: string) => cs?.coreCarries.findIndex((c) => c.id === id) ?? -1;
  const tankIdx = (id: string) => cs?.coreTanks.findIndex((c) => c.id === id) ?? -1;

  const getRoles = (p: PlacedUnit): RoleBadgeKind[] => {
    const roles: RoleBadgeKind[] = [];
    const id = p.champion.id;
    const ci = carryIdx(id);
    const ti = tankIdx(id);
    if (ci === 0) roles.push('main_carry');
    else if (ci === 1) roles.push('sub_carry');
    if (ti === 0) roles.push('main_tank');
    else if (ti === 1) roles.push('sub_tank');
    return roles;
  };

  const sorted = [...placedUnits].sort(
    (a, b) => Number(addedIds.has(b.champion.id)) - Number(addedIds.has(a.champion.id)) || b.champion.cost - a.champion.cost
  );
  const front = sorted.filter((p) => p.champion.isFrontline);
  const back = sorted.filter((p) => !p.champion.isFrontline);
  const { added, removed } = variant.diffFromPrev;

  const renderGroup = (title: string, color: string, list: PlacedUnit[]) =>
    list.length > 0 && (
      <div>
        <div className={`mb-2.5 text-[28px] font-bold leading-tight lg:mb-1.5 lg:text-[13px] ${color}`}>
          {title} · {list.length}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 lg:gap-1.5 xl:grid-cols-5">
          {list.map((p) => (
            <UnitCard
              key={p.champion.id}
              champ={p.champion}
              roles={getRoles(p)}
              isNew={addedIds.has(p.champion.id)}
              isCollab={p.isCollab}
            />
          ))}
        </div>
      </div>
    );

  return (
    <section className="gold-panel flex flex-col gap-3.5 rounded-xl p-3 sm:p-4 lg:gap-3">
      <div className="flex flex-col gap-2.5 lg:gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[24px] text-slate-300 lg:text-[13px] lg:text-slate-400">
            <span>
              人口 <b className="text-slate-100">{placedUnits.length}</b>/{variant.level}
            </span>
            <span>
              前排 <b className="text-amber-300">{frontlineCount}</b> · 后排{' '}
              <b className="text-cyan-300">{backlineCount}</b>
            </span>
            <span>
              总费 <b className="text-slate-100">{totalCost}G</b>
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleBoard}
            aria-pressed={showBoard}
            className={`flex shrink-0 items-center gap-2 rounded-full border px-5 py-2.5 text-[24px] font-semibold transition lg:gap-1 lg:px-3 lg:py-1.5 lg:text-[13px] ${
              showBoard
                ? 'border-[#C8AA6E] bg-[#C8AA6E] text-slate-950'
                : 'border-slate-600 bg-[#10182A] text-slate-200 hover:border-[#C8AA6E]/70'
            }`}
          >
            <LayoutGrid className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
            站位图
          </button>
        </div>

        {/* Compact icon legend */}
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[20px] text-slate-300 lg:gap-x-3 lg:gap-y-1 lg:text-[11px] lg:text-slate-400">
          {(['main_carry', 'sub_carry', 'main_tank', 'sub_tank'] as RoleBadgeKind[]).map((kind) => {
            const { title, cls, Icon } = ROLE_ICON_CONFIG[kind];
            return (
              <span key={kind} className="inline-flex items-center gap-1.5 lg:gap-1">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full lg:h-3.5 lg:w-3.5 ${cls}`}>
                  <Icon className="h-3.5 w-3.5 lg:h-2 lg:w-2" />
                </span>
                {title}
              </span>
            );
          })}
          <span className="inline-flex items-center gap-1.5 lg:gap-1">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pink-500 text-white ring-1 ring-pink-200/90 lg:h-3.5 lg:w-3.5">
              <Sparkles className="h-3.5 w-3.5 lg:h-2 lg:w-2" />
            </span>
            合奏
          </span>
        </div>
      </div>

      {(added.length > 0 || removed.length > 0) && (
        <div className="rounded-xl border border-[#C8AA6E]/30 bg-[#C8AA6E]/5 px-3 py-3 lg:rounded-lg lg:px-2.5 lg:py-2">
          <div className="mb-2.5 flex items-center gap-2 text-[28px] font-bold leading-tight text-[#F0E6D2] lg:mb-1.5 lg:gap-1 lg:text-[13px]">
            <ArrowRight className="h-6 w-6 shrink-0 text-[#C8AA6E] lg:h-4 lg:w-4" />
            这一步怎么变阵
          </div>
          <div className="flex flex-col gap-3 lg:gap-1.5">
            {added.length > 0 && (
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start lg:gap-1.5">
                <span className="flex w-fit shrink-0 items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[22px] font-bold text-emerald-300 lg:mt-0.5 lg:gap-0.5 lg:rounded lg:px-1.5 lg:py-0.5 lg:text-[12px]">
                  <Plus className="h-5 w-5 lg:h-3 lg:w-3" />上
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {added.map((c) => (
                    <span
                      key={c.id}
                      className={`flex items-center gap-1.5 rounded-lg border bg-emerald-950/30 py-1 pl-1 pr-2.5 text-[22px] font-semibold text-emerald-100 lg:gap-1 lg:rounded-md lg:py-0.5 lg:pl-0.5 lg:pr-1.5 lg:text-[13px] ${getCostBorderClass(c.cost)}`}
                    >
                      <img src={c.avatarUrl} alt="" className="h-10 w-10 rounded-md object-cover lg:h-6 lg:w-6 lg:rounded" />
                      {c.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {removed.length > 0 && (
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start lg:gap-1.5">
                <span className="flex w-fit shrink-0 items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[22px] font-bold text-rose-300 lg:mt-0.5 lg:gap-0.5 lg:rounded lg:px-1.5 lg:py-0.5 lg:text-[12px]">
                  <Minus className="h-5 w-5 lg:h-3 lg:w-3" />下
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {removed.map((c) => (
                    <span
                      key={c.id}
                      className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-950/25 py-1 pl-1 pr-2.5 text-[22px] font-semibold text-rose-200/90 lg:gap-1 lg:rounded-md lg:py-0.5 lg:pl-0.5 lg:pr-1.5 lg:text-[13px]"
                    >
                      <img src={c.avatarUrl} alt="" className="h-10 w-10 rounded-md object-cover opacity-70 lg:h-6 lg:w-6 lg:rounded" />
                      {c.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4 lg:gap-3">
        {renderGroup('前排', 'text-amber-300', front)}
        {renderGroup('后排', 'text-cyan-300', back)}
      </div>

      {variant.unlockWarning && variant.unlockWarning.length > 0 && (
        <div className="rounded-xl border border-purple-500/35 bg-purple-950/20 p-3.5 text-[22px] leading-relaxed text-purple-100/90 lg:rounded-lg lg:p-2.5 lg:text-xs">
          <div className="mb-1.5 flex items-center gap-2 font-bold text-purple-300 lg:mb-1 lg:gap-1.5">
            <AlertTriangle className="h-6 w-6 shrink-0 lg:h-3.5 lg:w-3.5" />
            当前阵容含解锁弈子
          </div>
          <ul className="space-y-1">
            {variant.unlockWarning.map((w, i) => (
              <li key={i}>• {w}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
