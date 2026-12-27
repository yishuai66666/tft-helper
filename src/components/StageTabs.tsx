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
  const activeVariantRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    activeBtnRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeStageKey]);
  useEffect(() => {
    activeVariantRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeStageKey, activeVariantIndex]);
  const activeStage = stages.find((s) => s.key === activeStageKey) || stages[0];
  const activeVariant = activeStage.variants[activeVariantIndex] || activeStage.variants[0];
  const showPivotCarryBar = Boolean(onChangePivotCarryId);

  return (
    <div className="flex flex-col gap-3 lg:gap-2">
      {/* Main 6-stage timeline (horizontal scroll on mobile, 6-col grid on desktop) */}
      <div
        data-no-swipe
        className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6 lg:gap-1.5 lg:pb-0.5"
      >
        {stages.map((stage, idx) => {
          const isActive = stage.key === activeStageKey;
          const isSmeechUnlock = stage.key === 'lv9_unlock';
          const isCap = stage.key === 'lv10_cap';

          return (
            <button
              key={stage.key}
              ref={isActive ? activeBtnRef : null}
              type="button"
              onClick={() => onSelectStage(stage.key)}
              className={`group relative flex w-[255px] shrink-0 snap-start flex-col items-start rounded-xl border px-4 py-3 text-left transition sm:w-auto lg:rounded-lg lg:px-3 lg:py-2 ${
                isActive
                  ? isCap
                    ? 'border-pink-400/80 bg-gradient-to-br from-fuchsia-950/70 via-slate-900 to-cyan-950/60 shadow-[0_0_20px_rgba(232,121,249,0.22)]'
                    : isSmeechUnlock
                    ? 'border-amber-400/80 bg-gradient-to-br from-amber-950/60 to-slate-900 shadow-[0_0_18px_rgba(245,158,11,0.2)]'
                    : 'border-[#C8AA6E] bg-gradient-to-br from-[#C8AA6E]/20 to-[#111827] shadow-[0_0_16px_rgba(200,170,110,0.16)]'
                  : 'border-slate-800 bg-[#0E1525]/85 hover:border-slate-600'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1 text-[20px] lg:text-[10px]">
                <span className={isActive ? 'text-[#F0E6D2] font-semibold' : 'text-slate-400 lg:text-slate-500'}>
                  STEP {idx + 1} · {stage.roundHint}
                </span>
                {isSmeechUnlock && (
                  <LockOpen className="h-5 w-5 shrink-0 text-amber-400 lg:h-3 lg:w-3" />
                )}
                {isCap && <Crown className="h-5 w-5 shrink-0 text-pink-300 lg:h-3 lg:w-3" />}
                {isActive && !isSmeechUnlock && !isCap && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#C8AA6E] lg:h-3 lg:w-3" />
                )}
              </div>
              <div
                className={`mt-1 text-[30px] font-bold leading-tight lg:mt-0.5 lg:text-xs ${
                  isActive ? 'text-white' : 'text-slate-200 group-hover:text-white lg:text-slate-300'
                }`}
              >
                {stage.shortTitle}
              </div>
              <div className="mt-0.5 w-full truncate text-[22px] text-slate-300 lg:text-[10px] lg:text-slate-400">
                {stage.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-variant switcher (horizontal scroll on mobile) */}
      <div data-no-swipe className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 px-0.5 sm:px-1">
        <div className="flex w-full min-w-0 flex-nowrap items-center gap-2.5 overflow-x-auto no-scrollbar snap-x pb-0.5 sm:flex-wrap sm:overflow-visible lg:gap-1.5">
          {activeStage.variants.map((v, i) => {
            const active = i === activeVariantIndex;
            return (
              <button
                key={v.key}
                ref={active ? activeVariantRef : null}
                type="button"
                onClick={() => onSelectVariant(i)}
                className={`flex shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2.5 text-[21px] font-semibold transition sm:px-5 sm:py-3 sm:text-[24px] lg:gap-1 lg:px-3 lg:py-1 lg:text-xs ${
                  active
                    ? 'border-[#C8AA6E] bg-[#C8AA6E] text-slate-950'
                    : 'border-slate-700 bg-[#10182A] text-slate-300 hover:border-[#C8AA6E]/60'
                }`}
              >
                {v.label}
                {v.badge && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[17px] font-bold sm:px-2.5 sm:text-[20px] lg:px-1.5 lg:py-0 lg:text-[10px] ${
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
            <span className="shrink-0 whitespace-nowrap rounded-full border border-fuchsia-400/60 bg-fuchsia-500/15 px-4 py-2 text-[22px] font-semibold text-fuchsia-200 lg:px-2.5 lg:py-0.5 lg:text-[11px]">
              自定义微调中
            </span>
          )}
        </div>

        <span className="w-full text-center text-[20px] text-slate-400 sm:hidden">
          ← 左右滑动切换等级与方案 →
        </span>
      </div>

      {/* Looted 4-cost pivot carry selector: drives early/mid transition and global damage route */}
      {showPivotCarryBar && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-orange-500/35 bg-orange-950/20 px-3 py-3 lg:gap-1.5 lg:rounded-lg lg:px-2.5 lg:py-1.5">
          <span className="mr-1 flex w-full flex-wrap items-center gap-1.5 text-[24px] font-semibold text-orange-200 sm:w-auto lg:gap-1 lg:text-[11px]">
            <Crosshair className="h-5 w-5 shrink-0 text-orange-400 lg:h-3.5 lg:w-3.5" />
            嫖牌过渡核心（4费）：
            {activeVariant?.coreSummary?.damageFocus && (
              <span className="rounded-full border border-orange-400/40 bg-orange-500/15 px-2.5 py-0.5 text-[20px] font-bold text-orange-100 lg:px-1.5 lg:text-[9.5px]">
                当前路线 · {activeVariant.coreSummary.damageFocus}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => onChangePivotCarryId?.(null)}
            className={`rounded-full border px-4 py-2 text-[24px] font-semibold transition lg:px-2.5 lg:py-0.5 lg:text-[11px] ${
              !pivotCarryId
                ? 'border-orange-400 bg-orange-400 text-slate-950'
                : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-orange-400/60'
            }`}
          >
            不指定（自动）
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
                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-[24px] font-medium transition lg:gap-1 lg:px-2 lg:py-0.5 lg:text-[11px] ${
                  selected
                    ? 'border-[#C8AA6E] bg-[#C8AA6E] text-slate-950 font-bold'
                    : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-[#C8AA6E]/70'
                }`}
                title={`前期嫖到 ${name}（${dmg === 'ad' ? 'AD物理' : 'AP法系'} · ${champ.traits.join('/')}）时选择：前中后期全部围绕该输出路线过渡，不再物理/法术横跳`}
              >
                <img
                  src={champ.avatarUrl}
                  alt={name}
                  className="h-9 w-9 rounded-full object-cover lg:h-4 lg:w-4"
                />
                <span>{name}</span>
                <span
                  className={`rounded px-2 py-0.5 text-[20px] font-bold lg:px-1 lg:py-0 lg:text-[9px] ${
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
