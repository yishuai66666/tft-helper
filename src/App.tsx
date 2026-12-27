import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { BoardActionDock } from './components/BoardActionDock';
import { CoachingPanel } from './components/CoachingPanel';
import { CollabSelector } from './components/CollabSelector';
import { CoreEquipBar } from './components/CoreEquipBar';
import { HeaderBar } from './components/HeaderBar';
import { HexBoard } from './components/HexBoard';
import { MetaRankingsView } from './components/MetaRankingsView';
import { StageTabs } from './components/StageTabs';
import { TraitPanel } from './components/TraitPanel';
import { UnitRoster } from './components/UnitRoster';
import { CHAMPION_BY_ID, CHAMPION_BY_NAME, SMEECH, SONA } from './data/dataset';
import {
  DEFAULT_META_STATS,
  fetchLiveMetaStats,
  loadCachedMetaStats,
} from './data/metaStatsService';
import { COLLAB_PRESETS } from './data/s19Meta';
import {
  loadPersistedPlannerState,
  savePersistedPlannerState,
} from './data/plannerStorage';
import { autoPositionBoard } from './engine/boardLayout';
import { generateMatchPlan } from './engine/optimizer';
import { evaluateBoard } from './engine/traits';
import type {
  Champion,
  EmblemMap,
  HexCoord,
  MetaCompRanking,
  MetaStatsSnapshot,
  PlacedUnit,
  StageKey,
} from './engine/types';

interface HistoryEntry {
  id: string;
  label: string;
  ids: string[];
  savedAt: string;
}

const HISTORY_STORAGE_KEY = 'tft_s19_collab_history_v1';

function getDefaultCollabIds(): string[] {
  return COLLAB_PRESETS[0].names
    .map((n) => CHAMPION_BY_NAME.get(n)?.id)
    .filter((x): x is string => Boolean(x));
}

export function App() {
  const [initialState] = useState(() => loadPersistedPlannerState());
  const [activeView, setActiveView] = useState<'planner' | 'rankings'>(
    () => initialState.activeView ?? 'planner'
  );
  const [useMetaStrength, setUseMetaStrength] = useState(
    () => initialState.useMetaStrength ?? true
  );
  const [metaStats, setMetaStats] = useState<MetaStatsSnapshot>(() =>
    typeof window !== 'undefined' ? loadCachedMetaStats() : DEFAULT_META_STATS
  );
  const [isRefreshingMeta, setIsRefreshingMeta] = useState(false);
  const [metaRefreshError, setMetaRefreshError] = useState<string | null>(null);

  const [selectedCollabIds, setSelectedCollabIds] = useState<string[]>(() =>
    initialState.selectedCollabIds ?? getDefaultCollabIds()
  );
  const [emblems, setEmblems] = useState<EmblemMap>(() => initialState.emblems ?? {});
  const [excludeHardUnlocks, setExcludeHardUnlocks] = useState(
    () => initialState.excludeHardUnlocks ?? true
  );
  const [inspirationCount, setInspirationCount] = useState(
    () => initialState.inspirationCount ?? 0
  );
  const [pivotCarryId, setPivotCarryId] = useState<string | null>(
    () => initialState.pivotCarryId ?? null
  );
  const [coreCarryIds, setCoreCarryIds] = useState<string[]>(
    () => initialState.coreCarryIds ?? []
  );
  const [coreTankIds, setCoreTankIds] = useState<string[]>(
    () => initialState.coreTankIds ?? []
  );

  const [activeStageKey, setActiveStageKey] = useState<StageKey>(
    () => initialState.activeStageKey ?? 'lv9_smeech'
  );
  const [activeVariantIndex, setActiveVariantIndex] = useState(
    () => initialState.activeVariantIndex ?? 0
  );
  const [showBoard, setShowBoard] = useState(false);
  const [slideDir, setSlideDir] = useState<'left' | 'right' | null>(null);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'dock' | 'traits'>('dock');
  const [showReferenceDrawer, setShowReferenceDrawer] = useState(false);

  // Per-variant custom override (swap position or replace champion)
  const [customOverrides, setCustomOverrides] = useState<
    Record<string, PlacedUnit[]>
  >({});

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  // 浏览器缓存：刷新页面后保留合奏棋子、灵光进度、纹章、锁定核心与嫖牌核心
  useEffect(() => {
    savePersistedPlannerState({
      selectedCollabIds,
      emblems,
      excludeHardUnlocks,
      inspirationCount,
      pivotCarryId,
      coreCarryIds,
      coreTankIds,
      activeStageKey,
      activeVariantIndex,
      activeView,
      useMetaStrength,
    });
  }, [
    selectedCollabIds,
    emblems,
    excludeHardUnlocks,
    inspirationCount,
    pivotCarryId,
    coreCarryIds,
    coreTankIds,
    activeStageKey,
    activeVariantIndex,
    activeView,
    useMetaStrength,
  ]);

  const handleRefreshMeta = async () => {
    setIsRefreshingMeta(true);
    setMetaRefreshError(null);
    try {
      const fresh = await fetchLiveMetaStats(metaStats);
      setMetaStats(fresh);
    } catch (err) {
      setMetaRefreshError(err instanceof Error ? err.message : '网络请求失败');
    } finally {
      setIsRefreshingMeta(false);
    }
  };

  const handleApplyCoreFromComp = (comp: MetaCompRanking) => {
    setCoreCarryIds(comp.coreCarryIds.slice(0, 2));
    setCoreTankIds(comp.coreTankIds.slice(0, 2));
    setActiveStageKey('lv9_smeech');
    setActiveVariantIndex(0);
    setActiveView('planner');
  };

  const handlePinUnitAsCore = (unitId: string, kind: 'carry' | 'tank') => {
    if (kind === 'carry') {
      setCoreCarryIds((prev) => {
        if (prev.includes(unitId)) return prev;
        return [unitId, ...prev].slice(0, 2);
      });
    } else {
      setCoreTankIds((prev) => {
        if (prev.includes(unitId)) return prev;
        return [unitId, ...prev].slice(0, 2);
      });
    }
    setActiveStageKey('lv9_smeech');
    setActiveVariantIndex(0);
    setActiveView('planner');
  };

  const matchPlan = useMemo(
    () =>
      generateMatchPlan(selectedCollabIds, {
        emblems,
        excludeHardUnlocks,
        inspirationCount,
        pivotCarryId,
        coreCarryIds,
        coreTankIds,
        useMetaStrength,
        metaStats,
      }),
    [
      selectedCollabIds,
      emblems,
      excludeHardUnlocks,
      inspirationCount,
      pivotCarryId,
      coreCarryIds,
      coreTankIds,
      useMetaStrength,
      metaStats,
    ]
  );

  // Clear custom board overrides when inputs change
  const inspirationDone = inspirationCount >= 20;
  useEffect(() => {
    setCustomOverrides({});
  }, [
    selectedCollabIds,
    emblems,
    excludeHardUnlocks,
    inspirationDone,
    pivotCarryId,
    coreCarryIds,
    coreTankIds,
    useMetaStrength,
  ]);

  const collabIdSet = useMemo(
    () => new Set(selectedCollabIds.filter((id) => id !== SONA.id)),
    [selectedCollabIds]
  );

  const activeStage =
    matchPlan.stages.find((s) => s.key === activeStageKey) ||
    matchPlan.stages[0];
  const safeVariantIndex =
    activeVariantIndex < activeStage.variants.length ? activeVariantIndex : 0;
  const activeVariant = activeStage.variants[safeVariantIndex];

  useEffect(() => {
    if (activeVariantIndex !== safeVariantIndex) {
      setActiveVariantIndex(safeVariantIndex);
    }
  }, [activeVariantIndex, safeVariantIndex]);

  const overrideKey = `${activeStage.key}:${activeVariant.key}`;
  const customPlaced = customOverrides[overrideKey];

  const displayedPlacedUnits = customPlaced || activeVariant.placedUnits;
  const displayedEvaluation = useMemo(() => {
    if (!customPlaced) return activeVariant.evaluation;
    return evaluateBoard(
      customPlaced.map((p) => p.champion),
      collabIdSet,
      emblems
    );
  }, [customPlaced, activeVariant.evaluation, collabIdSet, emblems]);

  const handleSelectStage = (key: StageKey) => {
    setActiveStageKey(key);
    setActiveVariantIndex(0);
  };

  const stageIdx = matchPlan.stages.findIndex((s) => s.key === activeStage.key);
  const goStageBy = (delta: number) => {
    const next = matchPlan.stages[stageIdx + delta];
    if (!next) return;
    setSlideDir(delta > 0 ? 'left' : 'right');
    handleSelectStage(next.key);
  };
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const el = e.target as HTMLElement;
    setTouchStart(el.closest('[data-no-swipe]') ? null : { x: t.clientX, y: t.clientY });
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    setTouchStart(null);
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) goStageBy(dx < 0 ? 1 : -1);
  };

  const handleSwapPositions = (a: HexCoord, b: HexCoord) => {
    const base = [...displayedPlacedUnits];
    const idxA = base.findIndex(
      (p) => p.coord.row === a.row && p.coord.col === a.col
    );
    const idxB = base.findIndex(
      (p) => p.coord.row === b.row && p.coord.col === b.col
    );
    if (idxA === -1 && idxB === -1) return;

    const next = base.map((p, idx) => {
      if (idx === idxA) return { ...p, coord: b };
      if (idx === idxB) return { ...p, coord: a };
      return p;
    });
    setCustomOverrides((prev) => ({ ...prev, [overrideKey]: next }));
  };

  const handleReplaceUnit = (oldChampId: string, newChamp: Champion) => {
    const baseUnits = displayedPlacedUnits.map((p) =>
      p.champion.id === oldChampId ? newChamp : p.champion
    );
    const oldPlaced = displayedPlacedUnits.find(
      (p) => p.champion.id === oldChampId
    );
    const repositioned = autoPositionBoard(baseUnits, collabIdSet);
    const next = oldPlaced
      ? displayedPlacedUnits.map((p) =>
          p.champion.id === oldChampId
            ? {
                ...p,
                champion: newChamp,
                isCollab: newChamp.id === SONA.id || collabIdSet.has(newChamp.id),
              }
            : p
        )
      : repositioned;
    setCustomOverrides((prev) => ({ ...prev, [overrideKey]: next }));
  };

  const handleQuickSwapAlt = (alt: Champion) => {
    if (displayedPlacedUnits.some((p) => p.champion.id === alt.id)) return;
    const replaceable = displayedPlacedUnits
      .map((p) => p.champion)
      .filter((c) => c.id !== SMEECH.id && c.id !== SONA.id);
    if (replaceable.length === 0) return;

    const sameSide = replaceable.filter((c) => c.isFrontline === alt.isFrontline);
    const pool = sameSide.length > 0 ? sameSide : replaceable;
    pool.sort((a, b) => a.cost - b.cost);
    handleReplaceUnit(pool[0].id, alt);
  };

  const handleResetCustom = () => {
    setCustomOverrides((prev) => {
      const next = { ...prev };
      delete next[overrideKey];
      return next;
    });
  };

  const handleSaveHistory = () => {
    const names = selectedCollabIds
      .map((id) => CHAMPION_BY_ID.get(id)?.name)
      .filter((x): x is string => Boolean(x))
      .slice(0, 2)
      .join('/');
    const label = `${names || '合奏'} (${selectedCollabIds.length})`;
    const entry: HistoryEntry = {
      id: String(Date.now()),
      label,
      ids: selectedCollabIds,
      savedAt: new Date().toISOString(),
    };
    setHistory((prev) => [entry, ...prev].slice(0, 6));
  };

  const showCoreEquipBar =
    activeStage.key === 'lv8' ||
    activeStage.key === 'lv9_smeech' ||
    activeStage.key === 'lv10_cap';

  const hasDockContent =
    Boolean(activeVariant.temporaryUnlockUnits && activeVariant.temporaryUnlockUnits.length > 0) ||
    activeVariant.keepOnBench.length > 0 ||
    activeVariant.flexAlternatives.length > 0;

  const rosterEl = (
    <UnitRoster
      variant={activeVariant}
      placedUnits={displayedPlacedUnits}
      frontlineCount={displayedEvaluation.frontlineCount}
      backlineCount={displayedEvaluation.backlineCount}
      totalCost={displayedEvaluation.totalCost}
      showBoard={showBoard}
      onToggleBoard={() => setShowBoard((v) => !v)}
    />
  );
  const boardEl = (
    <div data-no-swipe>
      <HexBoard
        placedUnits={displayedPlacedUnits}
        stageDescription={activeVariant.description}
        targetLevel={activeVariant.level}
        frontlineCount={displayedEvaluation.frontlineCount}
        backlineCount={displayedEvaluation.backlineCount}
        totalCost={displayedEvaluation.totalCost}
        coreSummary={activeVariant.coreSummary}
        hasCustomOverride={Boolean(customPlaced)}
        onSwapPositions={handleSwapPositions}
        onReplaceUnit={handleReplaceUnit}
        onResetCustom={handleResetCustom}
      />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <HeaderBar
        activeView={activeView}
        onChangeActiveView={setActiveView}
        useMetaStrength={useMetaStrength}
        onToggleUseMetaStrength={() => setUseMetaStrength((v) => !v)}
        inspirationCount={inspirationCount}
        onChangeInspiration={setInspirationCount}
        emblems={emblems}
        onChangeEmblems={setEmblems}
        excludeHardUnlocks={excludeHardUnlocks}
        onToggleExcludeHardUnlocks={() => setExcludeHardUnlocks((v) => !v)}
        computeMs={matchPlan.computeMs}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3 px-2.5 py-2.5 sm:px-4 sm:py-3">
        {activeView === 'rankings' ? (
          <MetaRankingsView
            metaStats={metaStats}
            isRefreshing={isRefreshingMeta}
            refreshError={metaRefreshError}
            onRefresh={handleRefreshMeta}
            onApplyCoreFromComp={handleApplyCoreFromComp}
            onPinUnitAsCore={handlePinUnitAsCore}
          />
        ) : (
          <>
            <CollabSelector
              selectedIds={selectedCollabIds}
              onChangeSelectedIds={setSelectedCollabIds}
              diagnosis={matchPlan.diagnosis}
              history={history}
              onSaveHistory={handleSaveHistory}
              onApplyHistory={setSelectedCollabIds}
            />

            <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="flex flex-col gap-3">
              <StageTabs
                stages={matchPlan.stages}
                activeStageKey={activeStage.key}
                activeVariantIndex={safeVariantIndex}
                onSelectStage={handleSelectStage}
                onSelectVariant={setActiveVariantIndex}
                hasCustomOverride={Boolean(customPlaced)}
                pivotCarryId={pivotCarryId}
                onChangePivotCarryId={setPivotCarryId}
              />

              <div className="hidden lg:block">
                {showCoreEquipBar && (
                  <CoreEquipBar
                    stageKey={activeStage.key}
                    coreSummary={activeVariant.coreSummary}
                    coreCarryIds={coreCarryIds}
                    coreTankIds={coreTankIds}
                    metaStats={metaStats}
                    onChangeCoreCarryIds={setCoreCarryIds}
                    onChangeCoreTankIds={setCoreTankIds}
                  />
                )}
              </div>

              {/* Desktop 3-Column Team Planner Workspace */}
              <div className="hidden lg:grid gap-3 lg:grid-cols-[260px_minmax(0,1fr)_330px]">
                <TraitPanel
                  evaluation={displayedEvaluation}
                  unitCount={displayedPlacedUnits.length}
                  targetLevel={activeVariant.level}
                />

                <div className="flex min-w-0 flex-col gap-3">
                  {rosterEl}
                </div>

                <div className="flex min-w-0 flex-col gap-3">
                  {hasDockContent ? (
                    <BoardActionDock
                      variant={activeVariant}
                      onQuickSwapAlt={handleQuickSwapAlt}
                    />
                  ) : (
                    <div className="gold-panel rounded-xl px-4 py-5 text-center text-xs text-slate-400">
                      当前阶段暂无额外留牌与备选建议
                    </div>
                  )}
                </div>
              </div>

              {/* Mobile: roster first, details below */}
              <div key={activeStage.key} className={`flex flex-col gap-3 lg:hidden ${slideDir ? `stage-slide-${slideDir}` : ''}`}>
                {rosterEl}

                {showCoreEquipBar && (
                  <CoreEquipBar
                    stageKey={activeStage.key}
                    coreSummary={activeVariant.coreSummary}
                    coreCarryIds={coreCarryIds}
                    coreTankIds={coreTankIds}
                    metaStats={metaStats}
                    onChangeCoreCarryIds={setCoreCarryIds}
                    onChangeCoreTankIds={setCoreTankIds}
                  />
                )}

                <div
                  data-no-swipe
                  className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-[#0B111E] p-1.5"
                >
                  {[
                    { key: 'dock', label: '留牌备选' },
                    {
                      key: 'traits',
                      label: `羁绊 ${displayedEvaluation.activeNonUniqueCount}/9`,
                    },
                  ].map((t) => {
                    const active = mobilePanel === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setMobilePanel(t.key as typeof mobilePanel)}
                        className={`rounded-lg py-3.5 text-[26px] font-bold transition ${
                          active
                            ? 'bg-[#C8AA6E] text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {mobilePanel === 'dock' &&
                  (hasDockContent ? (
                    <BoardActionDock
                      variant={activeVariant}
                      onQuickSwapAlt={handleQuickSwapAlt}
                    />
                  ) : (
                    <div className="gold-panel rounded-xl px-4 py-6 text-center text-[24px] text-slate-400">
                      当前阶段暂无额外留牌与备选建议
                    </div>
                  ))}
                {mobilePanel === 'traits' && (
                  <TraitPanel
                    evaluation={displayedEvaluation}
                    unitCount={displayedPlacedUnits.length}
                    targetLevel={activeVariant.level}
                  />
                )}
              </div>

              {/* Low-priority collapsed reference drawer */}
              <div className="mt-1 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setShowReferenceDrawer((v) => !v)}
                  aria-expanded={showReferenceDrawer}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#0B111E]/70 px-3.5 py-3 text-[20px] font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200 sm:px-4 sm:py-3.5 sm:text-[22px] lg:py-2 lg:text-xs"
                >
                  <span className="sm:hidden">参考附录 · 运营/装备/海克斯</span>
                  <span className="hidden sm:inline">参考附录（节奏 / 装备 / 海克斯）</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {showReferenceDrawer ? '收起' : '展开'}
                    {showReferenceDrawer ? (
                      <ChevronUp className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
                    ) : (
                      <ChevronDown className="h-6 w-6 lg:h-3.5 lg:w-3.5" />
                    )}
                  </span>
                </button>
                {showReferenceDrawer && (
                  <CoachingPanel
                    variant={activeVariant}
                    metaStats={metaStats}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </main>
      {showBoard && activeView === 'planner' && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
          onClick={() => setShowBoard(false)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl bg-[#0B111E] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="关闭"
              onClick={() => setShowBoard(false)}
              className="sticky top-2 z-10 float-right mr-2 mt-2 flex h-12 w-12 items-center justify-center rounded-full border border-slate-600 bg-slate-900 text-2xl text-slate-200 hover:border-[#C8AA6E] lg:h-8 lg:w-8 lg:text-sm"
            >
              ✕
            </button>
            {boardEl}
          </div>
        </div>
      )}
    </div>
  );
}
