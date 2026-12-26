import { Package, RefreshCw, Trash2 } from 'lucide-react';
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
  const hasKeep = variant.keepOnBench.length > 0;
  const hasFlex = variant.flexAlternatives.length > 0;

  if (!hasTempUnlock && !hasKeep && !hasFlex) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      {/* 临时凑数牌 + 备战席留牌提示 */}
      {(hasTempUnlock || hasKeep) && (
        <div className="gold-panel flex flex-col gap-3.5 rounded-xl p-3.5 lg:gap-2.5 lg:p-3">
          {hasTempUnlock && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 px-3 py-3 lg:rounded-lg lg:px-2.5 lg:py-2">
              <div className="mb-2.5 flex items-center gap-2 text-[28px] font-bold leading-tight text-rose-300 lg:mb-1 lg:gap-1.5 lg:text-[11px]">
                <Trash2 className="h-6 w-6 shrink-0 lg:h-3.5 lg:w-3.5" />
                临时凑数（解锁史密奇后卖）
              </div>
              <div className="flex flex-wrap gap-2 lg:gap-1.5">
                {variant.temporaryUnlockUnits!.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center gap-2 rounded-lg border bg-slate-900/90 px-3 py-1.5 text-[24px] lg:gap-1 lg:rounded-md lg:px-1.5 lg:py-0.5 lg:text-[10.5px] ${getCostBorderClass(
                      c.cost
                    )}`}
                  >
                    <img
                      src={c.avatarUrl}
                      alt={c.name}
                      className="h-10 w-10 rounded-md object-cover lg:h-4 lg:w-4 lg:rounded-sm"
                    />
                    <span className="font-medium text-rose-100">{c.name}</span>
                    <span className="text-[20px] text-rose-300/85 lg:text-[9px]">{c.cost}G</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {hasKeep && (
            <div>
              <div className="mb-2.5 flex items-center justify-between text-[28px] font-bold leading-tight text-amber-300 lg:mb-1.5 lg:text-[11px]">
                <span className="flex items-center gap-2 lg:gap-1.5">
                  <Package className="h-6 w-6 shrink-0 lg:h-3.5 lg:w-3.5" />
                  备战席留牌
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 lg:gap-1.5">
                {variant.keepOnBench.map((item) => (
                  <div
                    key={item.champion.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0B111E] px-3 py-2.5 lg:items-start lg:gap-2 lg:rounded-md lg:px-2 lg:py-1.5"
                  >
                    <img
                      src={item.champion.avatarUrl}
                      alt={item.champion.name}
                      className={`h-14 w-14 shrink-0 rounded-lg border-2 object-cover lg:h-7 lg:w-7 lg:rounded lg:border ${getCostBorderClass(
                        item.champion.cost
                      )}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[26px] font-bold leading-tight text-slate-100 lg:truncate lg:text-[11px]">
                          {item.champion.name}
                          <span className="ml-2 text-[20px] font-normal text-amber-300 lg:ml-1 lg:text-[9px]">
                            {item.champion.cost}G
                          </span>
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-2.5 py-0.5 text-[20px] font-semibold lg:rounded lg:px-1 lg:py-0 lg:text-[9px] ${
                            item.priority === 'must'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-sky-500/15 text-sky-300'
                          }`}
                        >
                          {item.tag}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 不 D 牌灵活备选替换 */}
      {hasFlex && (
        <div className="gold-panel flex flex-col gap-3 rounded-xl p-3.5 lg:gap-2 lg:p-3">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="flex items-center gap-2 text-[28px] font-bold leading-tight text-cyan-300 lg:gap-1.5 lg:text-[11px]">
              <RefreshCw className="h-6 w-6 shrink-0 lg:h-3.5 lg:w-3.5" />
              备选替换
            </span>
            <span className="text-[20px] text-slate-400 lg:text-[10px]">点击替换</span>
          </div>

          <div className="space-y-3 lg:space-y-2">
            {variant.flexAlternatives.map((group) => (
              <div
                key={group.roleLabel}
                className="rounded-xl border border-slate-800/90 bg-[#0B111E] px-3 py-3 lg:rounded-lg lg:px-2.5 lg:py-2"
              >
                <div className="mb-2.5 flex items-baseline justify-between gap-2 lg:mb-1.5">
                  <span className="text-[24px] font-semibold text-slate-200 lg:text-[10.5px]">
                    {group.roleLabel}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 lg:gap-1.5">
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
                      className={`flex items-center gap-2 rounded-lg border bg-slate-900/90 px-3.5 py-2.5 text-[24px] transition hover:border-cyan-400 hover:bg-cyan-950/60 lg:gap-1 lg:rounded-md lg:px-1.5 lg:py-1 lg:text-[10.5px] ${getCostBorderClass(
                        c.cost
                      )}`}
                    >
                      <img
                        src={c.avatarUrl}
                        alt={c.name}
                        className="h-10 w-10 rounded-md object-cover lg:h-4 lg:w-4 lg:rounded-sm"
                      />
                      <span className="font-medium text-slate-100">{c.name}</span>
                      <span className="text-[20px] text-slate-400 lg:text-[9px]">{c.cost}G</span>
                      {matchedTraits.length > 0 && (
                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[20px] font-semibold text-cyan-300 lg:px-1 lg:py-0 lg:text-[8.5px]">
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
      )}
    </section>
  );
}
