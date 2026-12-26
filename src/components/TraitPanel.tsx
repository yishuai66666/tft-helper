import { useState } from 'react';
import { ChevronDown, ChevronUp, Music, Music2, ShieldAlert, Sparkles } from 'lucide-react';
import { TRAIT_BY_NAME } from '../data/dataset';
import type { BoardEvaluation } from '../engine/types';
import { getTraitTierBadgeClass } from './uiUtils';

interface TraitPanelProps {
  evaluation: BoardEvaluation;
  unitCount: number;
  targetLevel: number;
}

export function TraitPanel({
  evaluation,
  unitCount,
  targetLevel,
}: TraitPanelProps) {
  const [showInactive, setShowInactive] = useState(true);
  const [showUnique, setShowUnique] = useState(true);

  const nonUniqueActive = evaluation.traits.filter(
    (t) => t.active && !t.isUnique
  );
  const nonUniqueInactive = evaluation.traits.filter(
    (t) => !t.active && !t.isUnique
  );
  const uniqueActive = evaluation.traits.filter((t) => t.active && t.isUnique);

  const smeechPct = Math.min(100, (evaluation.activeNonUniqueCount / 9) * 100);

  return (
    <aside className="gold-panel flex h-fit flex-col gap-3.5 rounded-xl p-3.5 lg:gap-3 lg:p-3.5">
      {/* Smeech 9-Trait Progress Card */}
      <div
        className={`rounded-xl border p-3.5 lg:rounded-lg lg:p-2.5 ${
          evaluation.smeechUnlockReady
            ? 'border-emerald-400/70 bg-emerald-950/35'
            : 'border-amber-500/40 bg-amber-950/20'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[26px] font-bold leading-tight text-[#F0E6D2] lg:text-xs">
            非单人已激活羁绊
          </span>
          <span
            className={`font-mono text-[36px] font-extrabold leading-none lg:text-sm ${
              evaluation.smeechUnlockReady ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {evaluation.activeNonUniqueCount} / 9
          </span>
        </div>
        <div className="mt-2.5 h-3.5 w-full overflow-hidden rounded-full bg-slate-900 lg:mt-1.5 lg:h-2">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${smeechPct}%`,
              background: evaluation.smeechUnlockReady
                ? 'linear-gradient(90deg, #10b981, #34d399)'
                : 'linear-gradient(90deg, #f59e0b, #fbbf24)',
            }}
          />
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[22px] lg:mt-1.5 lg:text-[10px]">
          <span
            className={
              evaluation.smeechUnlockReady ? 'text-emerald-300 font-semibold' : 'text-slate-300 lg:text-slate-400'
            }
          >
            {evaluation.smeechUnlockReady
              ? '已满足史密奇解锁条件（需9级）！'
              : `距解锁史密奇还差 ${9 - evaluation.activeNonUniqueCount} 个非单人羁绊`}
          </span>
          <span className="text-slate-400 lg:text-slate-500">
            {unitCount}/{targetLevel} 人
          </span>
        </div>
      </div>

      {/* Jazz + Collab Quick Metrics */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:gap-2">
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 sm:block lg:rounded-lg lg:px-2 lg:py-1.5 ${
            evaluation.collabBreakpoint >= 3
              ? 'border-fuchsia-400/50 bg-fuchsia-950/25'
              : 'border-slate-800 bg-slate-900/60'
          }`}
        >
          <div className="flex items-center gap-2 text-[22px] font-semibold text-fuchsia-300 lg:gap-1 lg:text-[10px]">
            <Sparkles className="h-5 w-5 shrink-0 lg:h-3 lg:w-3" />
            灵光速度
          </div>
          <div className="text-[26px] font-bold text-white sm:mt-1 lg:mt-0.5 lg:text-xs">
            {evaluation.inspirationsPerRound > 0
              ? `${evaluation.inspirationsPerRound} 次/回合`
              : `差 ${Math.max(0, 3 - evaluation.collabCount)} 合奏`}
          </div>
        </div>
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 sm:block lg:rounded-lg lg:px-2 lg:py-1.5 ${
            evaluation.jazzActive
              ? 'border-cyan-400/50 bg-cyan-950/25'
              : 'border-slate-800 bg-slate-900/60'
          }`}
        >
          <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[22px] font-semibold text-cyan-300 lg:gap-1 lg:text-[10px]">
            <Music className="h-5 w-5 shrink-0 lg:h-3 lg:w-3" />
            爵士增益
          </div>
          <div className="whitespace-nowrap text-[24px] font-bold text-white sm:mt-1 sm:text-[26px] lg:mt-0.5 lg:text-xs">
            {evaluation.jazzActive ? `+${evaluation.jazzBonusPct}% 血/增伤` : '未激活'}
          </div>
        </div>
      </div>

      {/* Sona Producer Trait Suggestions (strictly 5 official bands) */}
      {evaluation.sonaProducerSuggestions.length > 0 && (
        <div className="rounded-xl border border-pink-400/45 bg-fuchsia-950/25 p-3.5 lg:rounded-lg lg:p-2.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 lg:mb-1.5">
            <span className="flex items-center gap-2 text-[26px] font-bold leading-tight text-pink-200 lg:gap-1.5 lg:text-[11px]">
              <Music2 className="h-6 w-6 shrink-0 text-cyan-300 lg:h-3.5 lg:w-3.5" />
              娑娜【音乐总监】推荐
            </span>
            <span className="text-[20px] text-pink-200/75 lg:text-[9.5px]">限5乐队</span>
          </div>
          <div className="space-y-2 lg:space-y-1.5">
            {evaluation.sonaProducerSuggestions.map((s) => {
              const trait = TRAIT_BY_NAME.get(s.traitName);
              return (
                <div
                  key={s.traitName}
                  className={`rounded-lg border px-3 py-2.5 lg:rounded-md lg:px-2 lg:py-1.5 ${
                    s.isTopPick
                      ? 'border-[#C8AA6E]/70 bg-[#C8AA6E]/10'
                      : 'border-slate-800 bg-slate-900/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[26px] lg:gap-1.5 lg:text-[11px]">
                    <span className="flex flex-wrap items-center gap-2 font-semibold text-white lg:gap-1.5">
                      {trait && (
                        <img
                          src={trait.iconUrl}
                          alt={s.traitName}
                          className="h-9 w-9 shrink-0 object-contain lg:h-4 lg:w-4"
                        />
                      )}
                      {s.traitName}
                      {s.isTopPick && (
                        <span className="rounded bg-[#C8AA6E] px-2 py-0.5 text-[20px] font-bold text-slate-950 lg:px-1 lg:py-0 lg:text-[9px]">
                          最佳推荐
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-[20px] lg:gap-1 lg:text-[10px]">
                      {s.addsJazzTrait && (
                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[20px] font-semibold text-cyan-300 lg:px-1 lg:py-0 lg:text-[9px]">
                          爵士+1
                        </span>
                      )}
                      <span className="font-medium text-amber-300">
                        {s.effect === 'activate'
                          ? `激活 ${s.toBreakpoint}`
                          : s.effect === 'upgrade'
                          ? `升档 ${s.toBreakpoint}`
                          : '团队光环'}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Non-Unique Traits */}
      <div className="space-y-2.5 lg:space-y-1.5">
        <div className="flex items-center justify-between px-0.5 text-[24px] font-semibold text-slate-300 lg:text-[11px] lg:text-slate-400">
          <span>计入史密奇的羁绊 ({nonUniqueActive.length})</span>
          <span className="text-[20px] text-slate-400 lg:text-[10px] lg:text-slate-500">单人除外</span>
        </div>
        {nonUniqueActive.map((t) => (
          <div
            key={t.name}
            title={t.trait.desc}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition lg:rounded-lg lg:px-2 lg:py-1.5 ${
              t.isCollab
                ? 'border-fuchsia-400/50 bg-fuchsia-950/25'
                : 'border-slate-700/70 bg-[#131D30]/90'
            }`}
          >
            <div className="flex min-w-0 items-center gap-3 lg:gap-2">
              <div
                className={`hex-clip flex h-14 w-14 shrink-0 items-center justify-center p-2 lg:h-7 lg:w-7 lg:p-1 ${getTraitTierBadgeClass(
                  t.tier
                )}`}
              >
                <img
                  src={t.trait.iconUrl}
                  alt={t.name}
                  className="h-8 w-8 object-contain lg:h-4 lg:w-4"
                  style={{
                    filter:
                      t.tier === 'gold' || t.tier === 'silver'
                        ? 'brightness(0)'
                        : 'brightness(0) invert(1)',
                  }}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 lg:gap-1">
                  <span className="truncate text-[28px] font-bold leading-tight text-slate-100 lg:text-xs">
                    {t.name}
                  </span>
                  {t.emblemCount > 0 && (
                    <span className="rounded bg-[#C8AA6E]/25 px-2 py-0.5 text-[20px] text-[#F0E6D2] lg:px-1 lg:py-0 lg:text-[9px]">
                      +{t.emblemCount}纹
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[22px] text-slate-400 lg:mt-0 lg:text-[10px]">
                  {t.trait.breakpoints.map((bp, i) => (
                    <span key={bp}>
                      {i > 0 && <span className="mx-1 text-slate-600 lg:mx-0.5">›</span>}
                      <span
                        className={
                          bp === t.currentBreakpoint
                            ? 'font-bold text-[#F0E6D2]'
                            : 'text-slate-500'
                        }
                      >
                        {bp}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-slate-900/90 px-3 py-1 font-mono text-[28px] font-bold leading-tight text-white lg:rounded lg:px-1.5 lg:py-0.5 lg:text-xs">
              {t.effectiveCount}
            </span>
          </div>
        ))}
      </div>

      {/* Active Unique Traits (NOT counted toward Smeech 9) */}
      {uniqueActive.length > 0 && (
        <div className="space-y-2 border-t border-slate-800 pt-3 lg:space-y-1.5 lg:pt-2">
          <button
            type="button"
            onClick={() => setShowUnique((v) => !v)}
            className="flex w-full items-center justify-between px-0.5 text-[24px] font-semibold text-violet-300/90 hover:text-violet-200 lg:text-[11px]"
          >
            <span className="flex items-center gap-2 lg:gap-1">
              <ShieldAlert className="h-6 w-6 lg:h-3 lg:w-3" />
              单人专属 ({uniqueActive.length} · 不计9)
            </span>
            {showUnique ? (
              <ChevronUp className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
            ) : (
              <ChevronDown className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
            )}
          </button>
          {showUnique &&
            uniqueActive.map((t) => (
              <div
                key={t.name}
                title={t.trait.desc}
                className="flex items-center justify-between rounded-xl border border-violet-500/25 bg-violet-950/20 px-3 py-2.5 opacity-90 lg:rounded-lg lg:px-2 lg:py-1"
              >
                <div className="flex min-w-0 items-center gap-3 lg:gap-2">
                  <div
                    className={`hex-clip flex h-11 w-11 shrink-0 items-center justify-center p-1.5 lg:h-6 lg:w-6 lg:p-1 ${getTraitTierBadgeClass(
                      'unique'
                    )}`}
                  >
                    <img
                      src={t.trait.iconUrl}
                      alt={t.name}
                      className="h-6 w-6 object-contain brightness-0 invert lg:h-3.5 lg:w-3.5"
                    />
                  </div>
                  <span className="truncate text-[24px] font-medium text-violet-100 lg:text-[11px]">
                    {t.name}
                  </span>
                </div>
                <span className="shrink-0 text-[20px] text-violet-300/80 lg:text-[10px]">不计</span>
              </div>
            ))}
        </div>
      )}

      {/* Inactive Traits */}
      {nonUniqueInactive.length > 0 && (
        <div className="space-y-2 border-t border-slate-800 pt-3 lg:space-y-1 lg:pt-2">
          <button
            type="button"
            onClick={() => setShowInactive((v) => !v)}
            className="flex w-full items-center justify-between px-0.5 text-[24px] font-medium text-slate-400 hover:text-slate-200 lg:text-[11px] lg:text-slate-500"
          >
            <span>未激活凑差羁绊 ({nonUniqueInactive.length})</span>
            {showInactive ? (
              <ChevronUp className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
            ) : (
              <ChevronDown className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
            )}
          </button>
          {showInactive && (
            <div className="flex flex-wrap gap-2 pt-1 lg:gap-1 lg:pt-0.5">
              {nonUniqueInactive.slice(0, 12).map((t) => (
                <span
                  key={t.name}
                  title={t.trait.desc}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-[22px] text-slate-300 lg:gap-1 lg:rounded lg:px-1.5 lg:py-0.5 lg:text-[10px] lg:text-slate-400"
                >
                  <img
                    src={t.trait.iconUrl}
                    alt={t.name}
                    className="h-6 w-6 opacity-60 lg:h-3 lg:w-3 lg:opacity-50"
                  />
                  {t.name}
                  <span className="font-mono text-slate-400 lg:text-slate-500">
                    {t.effectiveCount}/{t.trait.breakpoints[0]}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
