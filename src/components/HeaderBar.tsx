import { useState } from 'react';
import {
  Music2,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { NON_UNIQUE_TRAITS, S19_DATA } from '../data/dataset';
import { COLLAB_TRAIT_NAME } from '../engine/traits';
import type { EmblemMap } from '../engine/types';

interface HeaderBarProps {
  activeView: 'planner' | 'rankings';
  onChangeActiveView: (view: 'planner' | 'rankings') => void;
  useMetaStrength: boolean;
  onToggleUseMetaStrength: () => void;
  inspirationCount: number;
  onChangeInspiration: (next: number) => void;
  emblems: EmblemMap;
  onChangeEmblems: (next: EmblemMap) => void;
  excludeHardUnlocks: boolean;
  onToggleExcludeHardUnlocks: () => void;
  computeMs: number;
}

export function HeaderBar({
  activeView,
  onChangeActiveView,
  useMetaStrength,
  onToggleUseMetaStrength,
  inspirationCount,
  onChangeInspiration,
  emblems,
  onChangeEmblems,
  excludeHardUnlocks,
  onToggleExcludeHardUnlocks,
  computeMs,
}: HeaderBarProps) {
  const [showEmblemModal, setShowEmblemModal] = useState(false);

  const totalEmblems = Object.values(emblems).reduce((a, b) => a + b, 0);
  const progressPct = Math.min(100, (inspirationCount / 20) * 100);
  const nextDrop = 7 - (inspirationCount % 7);
  const sonaReady = inspirationCount >= 20;

  const adjustableTraits = NON_UNIQUE_TRAITS.filter(
    (t) => t.name !== COLLAB_TRAIT_NAME
  );

  const updateEmblem = (traitName: string, delta: number) => {
    const nextQty = Math.max(0, Math.min(3, (emblems[traitName] || 0) + delta));
    const next = { ...emblems };
    if (nextQty === 0) delete next[traitName];
    else next[traitName] = nextQty;
    onChangeEmblems(next);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#C8AA6E]/25 bg-[#090D16]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-3 py-2 sm:px-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3 md:py-2.5">
          {/* Row 1 on mobile: Brand + View Switcher */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg p-[1.5px] prismatic-border shadow-lg">
                <div className="flex h-full w-full items-center justify-center rounded-[6.5px] bg-[#0B1120]">
                  <Music2 className="h-4 w-4 sm:h-5 sm:w-5 text-[#F0E6D2]" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate text-sm font-bold tracking-wide prismatic-text sm:text-lg">
                    云顶 S19 助手
                  </h1>
                  <span className="hidden sm:inline rounded border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#F0E6D2]">
                    {S19_DATA.season} · v{S19_DATA.version}
                  </span>
                </div>
                <p className="hidden md:block text-[11px] text-slate-400">
                  合奏 107 · 双C双坦核心定阵 · 版本强度校准（计算 {computeMs}ms）
                </p>
              </div>
            </div>

            {/* Primary View Switcher */}
            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0D1526] p-0.5">
              <button
                type="button"
                onClick={() => onChangeActiveView('planner')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                  activeView === 'planner'
                    ? 'bg-[#C8AA6E] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                合奏规划
              </button>
              <button
                type="button"
                onClick={() => onChangeActiveView('rankings')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                  activeView === 'rankings'
                    ? 'bg-[#C8AA6E] text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <TrendingUp className="h-3 w-3" />
                版本强度榜
              </button>
            </div>
          </div>

          {/* Inspiration Progress Tracker (compact on mobile, only in planner mode) */}
          {activeView === 'planner' && (
            <div className="flex flex-1 min-w-0 md:min-w-[260px] md:max-w-[430px] flex-col gap-1 rounded-lg border border-cyan-500/25 bg-[#0E1729]/90 px-2.5 py-1 sm:px-3 sm:py-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                <span className="flex items-center gap-1 font-semibold text-cyan-300">
                  <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  灵光
                  <span className="rounded bg-cyan-500/15 px-1.5 py-0 font-mono text-cyan-200">
                    {inspirationCount}/20
                  </span>
                </span>
                <span className="truncate text-[10px] sm:text-[11px] text-slate-400">
                  {sonaReady ? (
                    <span className="font-semibold text-emerald-400">
                      已满20 · 高费实战
                    </span>
                  ) : (
                    <>
                      距免费牌差 <b className="text-amber-300">{nextDrop}</b> 次
                    </>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative h-1.5 sm:h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                      background: sonaReady
                        ? 'linear-gradient(90deg, #10b981, #0ac8b9)'
                        : 'linear-gradient(90deg, #38bdf8, #c084fc, #f472b6)',
                    }}
                  />
                  <span className="absolute top-0 bottom-0 left-[35%] w-[1px] bg-white/30" />
                  <span className="absolute top-0 bottom-0 left-[70%] w-[1px] bg-white/30" />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {[1, 3, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChangeInspiration(Math.min(40, inspirationCount + n))}
                      className="rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
                      title={`增加 ${n} 次灵光一闪`}
                    >
                      +{n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onChangeInspiration(sonaReady ? 0 : 20)}
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold transition ${
                      sonaReady
                        ? 'border-emerald-400/70 bg-emerald-500/25 text-emerald-200'
                        : 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30'
                    }`}
                  >
                    满20
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeInspiration(0)}
                    className="rounded border border-slate-700 bg-slate-800/80 p-1 text-slate-400 hover:text-white transition"
                    title="重置灵光进度"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Right controls */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={onToggleUseMetaStrength}
              className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                useMetaStrength
                  ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200'
                  : 'border-slate-700 bg-[#131C2E] text-slate-400 hover:text-slate-200'
              }`}
              title="开启时会将 MetaTFT 当前版本单卡/羁绊强度作为校准加权融入配阵"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              {useMetaStrength ? '强度校准' : '无校准'}
            </button>

            <button
              type="button"
              onClick={() => setShowEmblemModal(true)}
              className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                totalEmblems > 0
                  ? 'border-[#C8AA6E] bg-[#C8AA6E]/15 text-[#F0E6D2]'
                  : 'border-slate-700 bg-[#131C2E] text-slate-300 hover:border-[#C8AA6E]/60'
              }`}
            >
              <Plus className="h-3.5 w-3.5 text-[#C8AA6E]" />
              纹章
              {totalEmblems > 0 && (
                <span className="rounded-full bg-[#C8AA6E] px-1.5 py-0 text-[9.5px] font-bold text-slate-950">
                  {totalEmblems}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleExcludeHardUnlocks}
              className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                excludeHardUnlocks
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/50 bg-amber-500/10 text-amber-300'
              }`}
              title="开启时自动避开难解锁弈子"
            >
              {excludeHardUnlocks ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <ShieldOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {excludeHardUnlocks ? '已排除难解锁' : '含高难解锁'}
              </span>
              <span className="sm:hidden">
                {excludeHardUnlocks ? '排难' : '全卡'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Emblem Modal */}
      {showEmblemModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowEmblemModal(false)}
        >
          <div
            className="gold-panel w-full max-w-2xl rounded-xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#F0E6D2]">
                  配置当局已有非单人羁绊纹章
                </h2>
                <p className="text-xs text-slate-400">
                  纹章会实时计入所有阶段的羁绊激活数与 9 级解锁史密奇的 9 羁绊判定（合奏无纹章）
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmblemModal(false)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid max-h-[58vh] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
              {adjustableTraits.map((trait) => {
                const qty = emblems[trait.name] || 0;
                return (
                  <div
                    key={trait.id}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-2 transition ${
                      qty > 0
                        ? 'border-[#C8AA6E]/70 bg-[#C8AA6E]/10'
                        : 'border-slate-800 bg-slate-900/60'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={trait.iconUrl}
                        alt={trait.name}
                        className="h-5 w-5 shrink-0 opacity-90"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-slate-100">
                          {trait.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {trait.breakpoints.join('/')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateEmblem(trait.name, -1)}
                        disabled={qty === 0}
                        className="h-5 w-5 rounded border border-slate-700 text-xs text-slate-300 disabled:opacity-30 hover:bg-slate-800"
                      >
                        -
                      </button>
                      <span className="w-4 text-center text-xs font-bold text-[#F0E6D2]">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateEmblem(trait.name, 1)}
                        className="h-5 w-5 rounded border border-[#C8AA6E]/50 bg-[#C8AA6E]/15 text-xs text-[#F0E6D2] hover:bg-[#C8AA6E]/30"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => onChangeEmblems({})}
                className="text-xs text-slate-400 hover:text-rose-400 transition"
              >
                清空所有纹章
              </button>
              <button
                type="button"
                onClick={() => setShowEmblemModal(false)}
                className="rounded-lg bg-[#C8AA6E] px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-[#F0E6D2] transition"
              >
                完成并重算路线
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
