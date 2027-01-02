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
      className={`relative flex flex-col items-center gap-1 rounded-xl border bg-[#0B111E] px-1.5 pb-2 pt-2.5 lg:px-1 lg:pb-1.5 lg:pt-2 ${
        isNew ? 'border-emerald-400/80 shadow-[0_0_14px_rgba(52,211,153,0.25)]' : 'border-slate-800'
      }`}
    >
      {isNew && (
        <span className="absolute -top-1.5 left-1 z-10 rounded-full bg-emerald-400 px-1.5 py-0 text-[10px] font-extrabold leading-4 text-slate-950 lg:text-[11px]">
          新
        </span>
      )}
      <div className="relative">
        <img
          src={champ.avatarUrl}
          alt={champ.name}
          loading="lazy"
          className={`h-16 w-16 rounded-lg border-2 object-cover ${getCostBorderClass(
            champ.cost
          )}`}
        />
        {roles.length > 0 ? (
          <div className="absolute -top-1.5 -right-1.5 flex items-center gap-0.5">
            {roles.map((role) => {
              const { title, cls, Icon } = ROLE_ICON_CONFIG[role];
              return (
                <span
                  key={role}
                  title={title}
                  aria-label={title}
                  className={`flex h-5 w-5 items-center justify-center rounded-full shadow ${cls}`}
                >
                  <Icon className="h-3 w-3" />
                </span>
              );
            })}
          </div>
        ) : (
          isCollab && (
            <span
              title="合奏"
              aria-label="合奏"
              className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-white shadow ring-1 ring-pink-200/90"
            >
              <Sparkles className="h-3 w-3" />
            </span>
          )
        )}
        {roles.length > 0 && isCollab && (
          <span
            title="合奏"
            aria-label="合奏"
            className="absolute -bottom-1 -left-1 flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-white shadow ring-1 ring-pink-200/90"
          >
            <Sparkles className="h-3 w-3" />
          </span>
        )}
        <span
          className={`absolute -bottom-1 -right-1 rounded px-1 py-0 text-[11px] font-bold leading-4 ${getCostBgClass(
            champ.cost
          )}`}
        >
          {champ.cost}
        </span>
      </div>
      <div className="mt-0.5 w-full truncate text-center text-[13px] font-bold leading-snug text-white">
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
        <div className={`mb-1.5 text-[13px] font-bold leading-tight ${color}`}>
          {title} · {list.length}
        </div>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5">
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
    <section className="gold-panel flex flex-col gap-3 rounded-xl p-3 sm:p-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-300 lg:text-slate-400">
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
            className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition lg:text-[13px] ${
              showBoard
                ? 'border-[#C8AA6E] bg-[#C8AA6E] text-slate-950'
                : 'border-slate-600 bg-[#10182A] text-slate-200 hover:border-[#C8AA6E]/70'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            站位图
          </button>
        </div>

        {/* Compact icon legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-300 lg:text-slate-400">
          {(['main_carry', 'sub_carry', 'main_tank', 'sub_tank'] as RoleBadgeKind[]).map((kind) => {
            const { title, cls, Icon } = ROLE_ICON_CONFIG[kind];
            return (
              <span key={kind} className="inline-flex items-center gap-1">
                <span className={`flex h-4 w-4 items-center justify-center rounded-full lg:h-3.5 lg:w-3.5 ${cls}`}>
                  <Icon className="h-2.5 w-2.5 lg:h-2 lg:w-2" />
                </span>
                {title}
              </span>
            );
          })}
          <span className="inline-flex items-center gap-1">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-pink-500 text-white ring-1 ring-pink-200/90 lg:h-3.5 lg:w-3.5">
              <Sparkles className="h-2.5 w-2.5 lg:h-2 lg:w-2" />
            </span>
            合奏
          </span>
        </div>
      </div>

      {(added.length > 0 || removed.length > 0) && (
        <div className="rounded-lg border border-[#C8AA6E]/30 bg-[#C8AA6E]/5 px-2.5 py-2">
          <div className="mb-1.5 flex items-center gap-1 text-[13px] font-bold leading-tight text-[#F0E6D2]">
            <ArrowRight className="h-4 w-4 shrink-0 text-[#C8AA6E]" />
            这一步怎么变阵
          </div>
          <div className="flex flex-col gap-1.5">
            {added.length > 0 && (
              <div className="flex items-start gap-1.5">
                <span className="mt-0.5 flex w-fit shrink-0 items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-xs font-bold text-emerald-300">
                  <Plus className="h-3 w-3" />上
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {added.map((c) => (
                    <span
                      key={c.id}
                      className={`flex items-center gap-1 rounded-md border bg-emerald-950/30 py-0.5 pl-0.5 pr-1.5 text-[13px] font-semibold text-emerald-100 ${getCostBorderClass(c.cost)}`}
                    >
                      <img src={c.avatarUrl} alt="" className="h-6 w-6 rounded object-cover" />
                      {c.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {removed.length > 0 && (
              <div className="flex items-start gap-1.5">
                <span className="mt-0.5 flex w-fit shrink-0 items-center gap-0.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-xs font-bold text-rose-300">
                  <Minus className="h-3 w-3" />下
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {removed.map((c) => (
                    <span
                      key={c.id}
                      className="flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-950/25 py-0.5 pl-0.5 pr-1.5 text-[13px] font-semibold text-rose-200/90"
                    >
                      <img src={c.avatarUrl} alt="" className="h-6 w-6 rounded object-cover opacity-70" />
                      {c.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {renderGroup('前排', 'text-amber-300', front)}
        {renderGroup('后排', 'text-cyan-300', back)}
      </div>

      {variant.unlockWarning && variant.unlockWarning.length > 0 && (
        <div className="rounded-lg border border-purple-500/35 bg-purple-950/20 p-2.5 text-xs leading-relaxed text-purple-100/90">
          <div className="mb-1 flex items-center gap-1.5 font-bold text-purple-300">
            <AlertTriangle className="h-4 w-4 shrink-0 lg:h-3.5 lg:w-3.5" />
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
