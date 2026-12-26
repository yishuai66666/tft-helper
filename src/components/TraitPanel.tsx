import { useState } from 'react';
import { ChevronDown, ChevronUp, Music, ShieldAlert, Sparkles } from 'lucide-react';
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
    <aside className="gold-panel flex flex-col gap-3 rounded-xl p-3.5 h-fit">
      {/* Smeech 9-Trait Progress Card */}
      <div
        className={`rounded-lg border p-2.5 ${
          evaluation.smeechUnlockReady
            ? 'border-emerald-400/70 bg-emerald-950/35'
            : 'border-amber-500/40 bg-amber-950/20'
        }`}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#F0E6D2]">非单人已激活羁绊</span>
          <span
            className={`font-mono text-sm font-extrabold ${
              evaluation.smeechUnlockReady ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {evaluation.activeNonUniqueCount} / 9
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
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
        <div className="mt-1.5 flex items-center justify-between text-[10px]">
          <span
            className={
              evaluation.smeechUnlockReady ? 'text-emerald-300 font-semibold' : 'text-slate-400'
            }
          >
            {evaluation.smeechUnlockReady
              ? '已满足史密奇解锁条件（需9级）！'
              : `距解锁史密奇还差 ${9 - evaluation.activeNonUniqueCount} 个非单人羁绊`}
          </span>
          <span className="text-slate-500">
            {unitCount}/{targetLevel} 人
          </span>
        </div>
      </div>

      {/* Jazz + Collab Quick Metrics */}
      <div className="grid grid-cols-2 gap-2">
        <div
          className={`rounded-lg border px-2 py-1.5 ${
            evaluation.collabBreakpoint >= 3
              ? 'border-fuchsia-400/50 bg-fuchsia-950/25'
              : 'border-slate-800 bg-slate-900/60'
          }`}
        >
          <div className="flex items-center gap-1 text-[10px] text-fuchsia-300 font-semibold">
            <Sparkles className="h-3 w-3" />
            灵光速度
          </div>
          <div className="mt-0.5 text-xs font-bold text-white">
            {evaluation.inspirationsPerRound > 0
              ? `${evaluation.inspirationsPerRound} 次/回合`
              : `差 ${Math.max(0, 3 - evaluation.collabCount)} 合奏`}
          </div>
        </div>
        <div
          className={`rounded-lg border px-2 py-1.5 ${
            evaluation.jazzActive
              ? 'border-cyan-400/50 bg-cyan-950/25'
              : 'border-slate-800 bg-slate-900/60'
          }`}
        >
          <div className="flex items-center gap-1 text-[10px] text-cyan-300 font-semibold">
            <Music className="h-3 w-3" />
            爵士增益
          </div>
          <div className="mt-0.5 text-xs font-bold text-white">
            {evaluation.jazzActive ? `+${evaluation.jazzBonusPct}% 血/增伤` : '未激活'}
          </div>
        </div>
      </div>

      {/* Active Non-Unique Traits */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 px-0.5">
          <span>计入史密奇的羁绊 ({nonUniqueActive.length})</span>
          <span className="text-[10px] text-slate-500">单人除外</span>
        </div>
        {nonUniqueActive.map((t) => (
          <div
            key={t.name}
            title={t.trait.desc}
            className={`flex items-center justify-between rounded-lg border px-2 py-1.5 transition ${
              t.isCollab
                ? 'border-fuchsia-400/50 bg-fuchsia-950/25'
                : 'border-slate-700/70 bg-[#131D30]/90'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <div
                className={`hex-clip flex h-7 w-7 shrink-0 items-center justify-center p-1 ${getTraitTierBadgeClass(
                  t.tier
                )}`}
              >
                <img
                  src={t.trait.iconUrl}
                  alt={t.name}
                  className="h-4 w-4 object-contain brightness-0 invert-[0.1]"
                  style={{
                    filter:
                      t.tier === 'gold' || t.tier === 'silver'
                        ? 'brightness(0)'
                        : 'brightness(0) invert(1)',
                  }}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-bold text-slate-100">
                    {t.name}
                  </span>
                  {t.emblemCount > 0 && (
                    <span className="rounded bg-[#C8AA6E]/25 px-1 text-[9px] text-[#F0E6D2]">
                      +{t.emblemCount}纹
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400">
                  {t.trait.breakpoints.map((bp, i) => (
                    <span key={bp}>
                      {i > 0 && <span className="mx-0.5 text-slate-600">›</span>}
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
            <span className="rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-xs font-bold text-white">
              {t.effectiveCount}
            </span>
          </div>
        ))}
      </div>

      {/* Active Unique Traits (NOT counted toward Smeech 9) */}
      {uniqueActive.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-800 pt-2">
          <button
            type="button"
            onClick={() => setShowUnique((v) => !v)}
            className="flex w-full items-center justify-between text-[11px] font-semibold text-violet-300/90 hover:text-violet-200 px-0.5"
          >
            <span className="flex items-center gap-1">
              <ShieldAlert className="h-3 w-3" />
              单人专属 ({uniqueActive.length} · 不计9)
            </span>
            {showUnique ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {showUnique &&
            uniqueActive.map((t) => (
              <div
                key={t.name}
                title={t.trait.desc}
                className="flex items-center justify-between rounded-lg border border-violet-500/25 bg-violet-950/20 px-2 py-1 opacity-85"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`hex-clip flex h-6 w-6 shrink-0 items-center justify-center p-1 ${getTraitTierBadgeClass(
                      'unique'
                    )}`}
                  >
                    <img
                      src={t.trait.iconUrl}
                      alt={t.name}
                      className="h-3.5 w-3.5 object-contain brightness-0 invert"
                    />
                  </div>
                  <span className="truncate text-[11px] font-medium text-violet-100">
                    {t.name}
                  </span>
                </div>
                <span className="text-[10px] text-violet-300/70">不计</span>
              </div>
            ))}
        </div>
      )}

      {/* Inactive Traits */}
      {nonUniqueInactive.length > 0 && (
        <div className="space-y-1 border-t border-slate-800 pt-2">
          <button
            type="button"
            onClick={() => setShowInactive((v) => !v)}
            className="flex w-full items-center justify-between text-[11px] font-medium text-slate-500 hover:text-slate-300 px-0.5"
          >
            <span>未激活凑差羁绊 ({nonUniqueInactive.length})</span>
            {showInactive ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {showInactive && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {nonUniqueInactive.slice(0, 12).map((t) => (
                <span
                  key={t.name}
                  title={t.trait.desc}
                  className="flex items-center gap-1 rounded border border-slate-800 bg-slate-900/60 px-1.5 py-0.5 text-[10px] text-slate-400"
                >
                  <img
                    src={t.trait.iconUrl}
                    alt={t.name}
                    className="h-3 w-3 opacity-50"
                  />
                  {t.name}
                  <span className="font-mono text-slate-500">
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
