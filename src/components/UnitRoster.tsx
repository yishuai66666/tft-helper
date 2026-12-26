import { ArrowRight, LayoutGrid, Minus, Plus } from 'lucide-react';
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

function UnitCard({
  champ,
  tags,
  isNew,
  isCollab,
}: {
  champ: Champion;
  tags: { label: string; cls: string }[];
  isNew: boolean;
  isCollab: boolean;
}) {
  return (
    <div
      className={`relative flex flex-col items-center gap-1 rounded-xl border bg-[#0B111E] px-1 pb-1.5 pt-2 ${
        isNew ? 'border-emerald-400/80 shadow-[0_0_14px_rgba(52,211,153,0.25)]' : 'border-slate-800'
      }`}
    >
      {isNew && (
        <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded-full bg-emerald-400 px-1.5 text-[11px] font-extrabold leading-4 text-slate-950">
          新
        </span>
      )}
      <div className="relative">
        <img
          src={champ.avatarUrl}
          alt={champ.name}
          loading="lazy"
          className={`h-14 w-14 rounded-lg border-2 object-cover sm:h-16 sm:w-16 ${getCostBorderClass(
            champ.cost
          )}`}
        />
        <span
          className={`absolute -bottom-1 -right-1 rounded px-1 text-[11px] font-bold leading-4 ${getCostBgClass(
            champ.cost
          )}`}
        >
          {champ.cost}
        </span>
      </div>
      <div className="mt-0.5 w-full truncate text-center text-[13px] font-bold text-white">
        {champ.name}
      </div>
      <div className="flex min-h-[18px] flex-wrap items-center justify-center gap-0.5">
        {tags.map((t) => (
          <span
            key={t.label}
            className={`rounded border px-1 text-[11px] font-bold leading-4 ${t.cls}`}
          >
            {t.label}
          </span>
        ))}
        {isCollab && tags.length === 0 && (
          <span className="rounded border border-pink-400/40 bg-pink-500/10 px-1 text-[11px] font-bold leading-4 text-pink-200">
            合奏
          </span>
        )}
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

  const getTags = (p: PlacedUnit) => {
    const tags: { label: string; cls: string }[] = [];
    const id = p.champion.id;
    const ci = carryIdx(id);
    const ti = tankIdx(id);
    if (ci === 0) tags.push({ label: '主C', cls: 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200' });
    else if (ci === 1) tags.push({ label: '副C', cls: 'border-sky-400/50 bg-sky-500/20 text-sky-200' });
    if (ti === 0) tags.push({ label: '主坦', cls: 'border-amber-400/50 bg-amber-500/20 text-amber-200' });
    else if (ti === 1) tags.push({ label: '副坦', cls: 'border-orange-400/50 bg-orange-500/20 text-orange-200' });
    if (p.itemHolderRole === 'sona') tags.push({ label: '琴女', cls: 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200' });
    if (p.itemHolderRole === 'smeech') tags.push({ label: '史密奇', cls: 'border-rose-400/50 bg-rose-500/20 text-rose-200' });
    return tags;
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
        <div className={`mb-1.5 text-[13px] font-bold ${color}`}>
          {title} · {list.length}
        </div>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-5 xl:grid-cols-6">
          {list.map((p) => (
            <UnitCard
              key={p.champion.id}
              champ={p.champion}
              tags={getTags(p)}
              isNew={addedIds.has(p.champion.id)}
              isCollab={p.isCollab}
            />
          ))}
        </div>
      </div>
    );

  return (
    <section className="gold-panel flex flex-col gap-3 rounded-xl p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-slate-400">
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
          className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition ${
            showBoard
              ? 'border-[#C8AA6E] bg-[#C8AA6E] text-slate-950'
              : 'border-slate-600 bg-[#10182A] text-slate-200 hover:border-[#C8AA6E]/70'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          站位图
        </button>
      </div>
      {(added.length > 0 || removed.length > 0) && (
        <div className="rounded-lg border border-[#C8AA6E]/30 bg-[#C8AA6E]/5 px-2.5 py-2">
          <div className="mb-1.5 flex items-center gap-1 text-[13px] font-bold text-[#F0E6D2]">
            <ArrowRight className="h-4 w-4 text-[#C8AA6E]" />
            这一步怎么变阵
          </div>
          <div className="flex flex-col gap-1.5 text-[13px]">
            {added.length > 0 && (
              <div className="flex items-start gap-1.5">
                <span className="mt-0.5 flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[12px] font-bold text-emerald-300">
                  <Plus className="h-3 w-3" />上
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {added.map((c) => (
                    <span
                      key={c.id}
                      className={`flex items-center gap-1 rounded-md border bg-emerald-950/30 py-0.5 pl-0.5 pr-1.5 font-semibold text-emerald-100 ${getCostBorderClass(c.cost)}`}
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
                <span className="mt-0.5 flex shrink-0 items-center gap-0.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-[12px] font-bold text-rose-300">
                  <Minus className="h-3 w-3" />下
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {removed.map((c) => (
                    <span
                      key={c.id}
                      className="flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-950/25 py-0.5 pl-0.5 pr-1.5 font-semibold text-rose-200/90"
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

    </section>
  );
}


