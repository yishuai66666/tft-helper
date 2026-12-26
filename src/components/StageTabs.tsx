import { useEffect, useRef } from 'react';
import { CheckCircle2, Crown, Crosshair, LockOpen } from 'lucide-react';
import { CHAMPION_BY_NAME } from '../data/dataset';
import { PIVOT_84_CARRIES } from '../data/s19Meta';
import type { StageKey, StagePlan } from '../engine/types';

interface StageTabsProps {
  stages: StagePlan[];
  activeStageKey: StageKey;
  activeVariantIndex: number;
  onSelectStage: (key: StageKey) => void;
  onSelectVariant: (index: number) => void;
  hasCustomOverride: boolean;
  pivotCarryId?: string | null;
  onChangePivotCarryId?: (id: string | null) => void;
}

export function StageTabs({
  stages,
  activeStageKey,
  activeVariantIndex,
  onSelectStage,
  onSelectVariant,
  hasCustomOverride,
  pivotCarryId = null,
  onChangePivotCarryId,
}: StageTabsProps) {
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    activeBtnRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeStageKey]);
  const activeStage = stages.find((s) => s.key === activeStageKey) || stages[0];
  const activeVariant = activeStage.variants[activeVariantIndex] || activeStage.variants[0];
  const showPivotCarryBar =
    activeStageKey === 'lv8' && activeVariant?.key === 'lv8_pivot_84' && Boolean(onChangePivotCarryId);

  return (
    <div className="flex flex-col gap-2">
      {/* Main 6-stage timeline (horizontal scroll on mobile, 6-col grid on desktop) */}
      <div data-no-swipe className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 snap-x sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6">
        {stages.map((stage, idx) => {
          const isActive = stage.key === activeStageKey;
          const isSmeechUnlock = stage.key === 'lv9_unlock';
          const isCap = stage.key === 'lv10_cap';

          return (
            <button
              key={stage.key}
              type="button"
              onClick={() => onSelectStage(stage.key)}
              className={`group relative flex shrink-0 w-[128px] snap-start flex-col items-start rounded-lg border px-2.5 py-1.5 sm:w-auto sm:px-3 sm:py-2 text-left transition ${
                isActive
                  ? isCap
                    ? 'border-pink-400/80 bg-gradient-to-br from-fuchsia-950/70 via-slate-900 to-cyan-950/60 shadow-[0_0_20px_rgba(232,121,249,0.22)]'
                    : isSmeechUnlock
                    ? 'border-amber-400/80 bg-gradient-to-br from-amber-950/60 to-slate-900 shadow-[0_0_18px_rgba(245,158,11,0.2)]'
                    : 'border-[#C8AA6E] bg-gradient-to-br from-[#C8AA6E]/20 to-[#111827] shadow-[0_0_16px_rgba(200,170,110,0.16)]'
                  : 'border-slate-800 bg-[#0E1525]/85 hover:border-slate-600'
              }`}
            >
              <div className="flex w-full items-center justify-between text-[10px]">
                <span className={isActive ? 'text-[#F0E6D2] font-semibold' : 'text-slate-500'}>
                  STEP {idx + 1} · {stage.roundHint}
                </span>
                {isSmeechUnlock && (
                  <LockOpen className="h-3 w-3 text-amber-400" />
                )}
                {isCap && <Crown className="h-3 w-3 text-pink-300" />}
                {isActive && !isSmeechUnlock && !isCap && (
                  <CheckCircle2 className="h-3 w-3 text-[#C8AA6E]" />
                )}
              </div>
              <div
                className={`mt-0.5 text-xs font-bold ${
                  isActive ? 'text-white' : 'text-slate-300 group-hover:text-white'
                }`}
              >
                {stage.shortTitle}
              </div>
              <div className="mt-0.5 truncate w-full text-[10px] text-slate-400">
                {stage.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-variant switcher + Stage subtitle */}
      <div data-no-swipe className="flex flex-wrap items-center justify-between gap-2 px-0.5 sm:px-1">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
          {activeStage.variants.map((v, i) => {
            const active = i === activeVariantIndex;
            return (
              <button
                key={v.key}
                type="button"
                onClick={() => onSelectVariant(i)}
                className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] sm:px-3 sm:text-xs font-semibold transition ${
                  active
                    ? 'border-[#C8AA6E] bg-[#C8AA6E] text-slate-950'
                    : 'border-slate-700 bg-[#10182A] text-slate-300 hover:border-[#C8AA6E]/60'
                }`}
              >
                {v.label}
                {v.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active
                        ? 'bg-slate-950/20 text-slate-950'
                        : 'bg-cyan-500/15 text-cyan-300'
                    }`}
                  >
                    {v.badge}
                  </span>
                )}
              </button>
            );
          })}
          {hasCustomOverride && (
            <span className="rounded-full border border-fuchsia-400/60 bg-fuchsia-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-fuchsia-200">
              自定义微调中
            </span>
          )}
        </div>
        
        <span className="w-full text-center text-[12px] text-slate-500 sm:hidden">← 左右滑动切换等级 →</span>
      </div>

      {/* Pivot-84 Carry Selector */}
      {showPivotCarryBar && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-orange-500/35 bg-orange-950/20 px-2.5 py-1.5">
          <span className="flex items-center gap-1 text-[11px] font-semibold text-orange-200 mr-1">
            <Crosshair className="h-3.5 w-3.5 text-orange-400" />
            迫降 84 指定主 C（按自然来牌选）：
          </span>
          <button
            type="button"
            onClick={() => onChangePivotCarryId?.(null)}
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
              !pivotCarryId
                ? 'border-orange-400 bg-orange-400 text-slate-950'
                : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-orange-400/60'
            }`}
          >
            自动最优
          </button>
          {PIVOT_84_CARRIES.map(({ name, dmg }) => {
            const champ = CHAMPION_BY_NAME.get(name);
            if (!champ) return null;
            const selected = pivotCarryId === champ.id;
            return (
              <button
                key={champ.id}
                type="button"
                onClick={() => onChangePivotCarryId?.(selected ? null : champ.id)}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${
                  selected
                    ? 'border-[#C8AA6E] bg-[#C8AA6E] text-slate-950 font-bold'
                    : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-[#C8AA6E]/70'
                }`}
                title={`以 ${name}（${dmg === 'ad' ? 'AD物理' : 'AP法系'} · ${champ.traits.join('/')}）为核心重算迫降 84`}
              >
                <img
                  src={champ.avatarUrl}
                  alt={name}
                  className="h-4 w-4 rounded-full object-cover"
                />
                <span>{name}</span>
                <span
                  className={`rounded px-1 py-0 text-[9px] font-bold ${
                    selected
                      ? 'bg-slate-950/20 text-slate-950'
                      : dmg === 'ad'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-sky-500/20 text-sky-300'
                  }`}
                >
                  {dmg.toUpperCase()}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}



