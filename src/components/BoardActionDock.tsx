import { ArrowRight, Package, RefreshCw, Trash2 } from 'lucide-react';
import type { Champion, StageVariant } from '../engine/types';
import { getCostBorderClass } from './uiUtils';

interface BoardActionDockProps {
  variant: StageVariant;
  onQuickSwapAlt: (alt: Champion) => void;
}

export function BoardActionDock({
  variant,
  onQuickSwapAlt,
}: BoardActionDockProps) {
  const hasTempUnlock = Boolean(
    variant.temporaryUnlockUnits && variant.temporaryUnlockUnits.length > 0
  );
  const hasDiff =
    variant.diffFromPrev.added.length > 0 ||
    variant.diffFromPrev.removed.length > 0;
  const hasKeep = variant.keepOnBench.length > 0;
  const hasFlex = variant.flexAlternatives.length > 0;

  if (!hasTempUnlock && !hasDiff && !hasKeep && !hasFlex) {
    return null;
  }

  return (
    <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      {/* 左栏：临时凑数牌 + 备战席留牌提示 + 换牌对比 */}
      <div className="gold-panel flex flex-col gap-2.5 rounded-xl p-3">
        {hasTempUnlock && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 px-2.5 py-2">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-rose-300">
              <Trash2 className="h-3.5 w-3.5" />
              临时凑羁绊牌（解锁史密奇立刻卖）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {variant.temporaryUnlockUnits!.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center gap-1 rounded-md border bg-slate-900/90 px-1.5 py-0.5 text-[10.5px] ${getCostBorderClass(
                    c.cost
                  )}`}
                >
                  <img
                    src={c.avatarUrl}
                    alt={c.name}
                    className="h-4 w-4 rounded-sm object-cover"
                  />
                  <span className="font-medium text-rose-100">{c.name}</span>
                  <span className="text-[9px] text-rose-300/80">{c.cost}G</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasKeep && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-amber-300">
              <span className="flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5" />
                本阶段备战席留牌提示
              </span>
              <span className="text-[10px] font-normal text-slate-400">
                顺手留 {variant.keepOnBench.length} 张
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {variant.keepOnBench.map((item) => (
                <div
                  key={item.champion.id}
                  className="flex items-start gap-2 rounded-md border border-slate-800 bg-[#0B111E] px-2 py-1.5"
                >
                  <img
                    src={item.champion.avatarUrl}
                    alt={item.champion.name}
                    className={`h-7 w-7 shrink-0 rounded border object-cover ${getCostBorderClass(
                      item.champion.cost
                    )}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-bold text-slate-100">
                        {item.champion.name}
                        <span className="ml-1 text-[9px] font-normal text-amber-300">
                          {item.champion.cost}G
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded px-1 py-0 text-[9px] font-semibold ${
                          item.priority === 'must'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {item.tag}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-slate-400">
                      {item.reason}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasDiff && (
          <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] px-2.5 py-2">
            <div className="mb-1 flex items-center gap-1 text-[10.5px] font-bold text-[#F0E6D2]">
              <ArrowRight className="h-3.5 w-3.5 text-[#C8AA6E]" />
              较上一实战阶段换牌
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {variant.diffFromPrev.added.map((c) => (
                <span
                  key={`add-${c.id}`}
                  className={`flex items-center gap-1 rounded border bg-emerald-950/35 px-1.5 py-0.5 text-[10px] text-emerald-100 ${getCostBorderClass(
                    c.cost
                  )}`}
                >
                  <span className="font-bold text-emerald-400">+</span>
                  <img
                    src={c.avatarUrl}
                    alt={c.name}
                    className="h-3.5 w-3.5 rounded-sm object-cover"
                  />
                  {c.name}
                </span>
              ))}
              {variant.diffFromPrev.removed.map((c) => (
                <span
                  key={`rem-${c.id}`}
                  className="flex items-center gap-1 rounded border border-rose-500/30 bg-rose-950/25 px-1.5 py-0.5 text-[10px] text-rose-200/90 line-through decoration-rose-400/60"
                >
                  <span className="font-bold text-rose-400 no-underline">-</span>
                  {c.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 右栏：不 D 牌灵活备选替换 */}
      <div className="gold-panel flex flex-col gap-2 rounded-xl p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-300">
            <RefreshCw className="h-3.5 w-3.5" />
            不 D 牌灵活备选替换
          </span>
          <span className="text-[10px] text-slate-400">
            点击一键替换同定位最低费
          </span>
        </div>

        <div className="space-y-2">
          {variant.flexAlternatives.map((group) => (
            <div
              key={group.roleLabel}
              className="rounded-lg border border-slate-800/90 bg-[#0B111E] px-2.5 py-2"
            >
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-[10.5px] font-semibold text-slate-200">
                  {group.roleLabel}
                </span>
                <span className="truncate text-[9.5px] text-slate-500">
                  {group.hint}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  group.units ||
                  group.champions.map((champion) => ({
                    champion,
                    matchedTraits: [],
                  }))
                ).map(({ champion: c, matchedTraits }) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onQuickSwapAlt(c)}
                    title={`点击一键替换当前同定位最低费弈子为 ${c.name}（${c.cost}费 · ${c.traits.join('/')}${
                      matchedTraits.length > 0
                        ? ` · 联动：${matchedTraits.join('/')}`
                        : ''
                    }）`}
                    className={`flex items-center gap-1 rounded-md border bg-slate-900/90 px-1.5 py-1 text-[10.5px] transition hover:border-cyan-400 hover:bg-cyan-950/60 ${getCostBorderClass(
                      c.cost
                    )}`}
                  >
                    <img
                      src={c.avatarUrl}
                      alt={c.name}
                      className="h-4 w-4 rounded-sm object-cover"
                    />
                    <span className="font-medium text-slate-100">{c.name}</span>
                    <span className="text-[9px] text-slate-400">{c.cost}G</span>
                    {matchedTraits.length > 0 && (
                      <span className="rounded bg-cyan-500/20 px-1 py-0 text-[8.5px] font-semibold text-cyan-300">
                        {matchedTraits[0]}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
