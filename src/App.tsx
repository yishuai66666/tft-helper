import { useEffect, useMemo, useState } from 'react';
import { BoardActionDock } from './components/BoardActionDock';
import { CoachingPanel } from './components/CoachingPanel';
import { CollabSelector } from './components/CollabSelector';
import { CoreEquipBar } from './components/CoreEquipBar';
import { HeaderBar } from './components/HeaderBar';
import { HexBoard } from './components/HexBoard';
import { MetaRankingsView } from './components/MetaRankingsView';
import { StageTabs } from './components/StageTabs';
import { TraitPanel } from './components/TraitPanel';
import { CHAMPION_BY_ID, CHAMPION_BY_NAME, SMEECH, SONA } from './data/dataset';
import {
  DEFAULT_META_STATS,
  fetchLiveMetaStats,
  loadCachedMetaStats,
} from './data/metaStatsService';
import { COLLAB_PRESETS } from './data/s19Meta';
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
  const [activeView, setActiveView] = useState<'planner' | 'rankings'>('planner');
  const [useMetaStrength, setUseMetaStrength] = useState(true);
  const [metaStats, setMetaStats] = useState<MetaStatsSnapshot>(() =>
    typeof window !== 'undefined' ? loadCachedMetaStats() : DEFAULT_META_STATS
  );
  const [isRefreshingMeta, setIsRefreshingMeta] = useState(false);
  const [metaRefreshError, setMetaRefreshError] = useState<string | null>(null);

  const [selectedCollabIds, setSelectedCollabIds] = useState<string[]>(() =>
    getDefaultCollabIds()
  );
  const [emblems, setEmblems] = useState<EmblemMap>({});
  const [excludeHardUnlocks, setExcludeHardUnlocks] = useState(true);
  const [inspirationCount, setInspirationCount] = useState(0);
  const [pivotCarryId, setPivotCarryId] = useState<string | null>(null);
  const [coreCarryIds, setCoreCarryIds] = useState<string[]>([]);
  const [coreTankIds, setCoreTankIds] = useState<string[]>([]);

  const [activeStageKey, setActiveStageKey] = useState<StageKey>('lv9_smeech');
  const [activeVariantIndex, setActiveVariantIndex] = useState(0);
  const [mobilePanel, setMobilePanel] = useState<'guide' | 'traits' | 'dock' | 'items'>('guide');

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

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-2.5 sm:gap-3 px-2.5 py-2.5 sm:px-4 sm:py-3">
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

            {/* Mobile compact KPI strip (hidden on desktop) */}
            <div className="grid grid-cols-3 gap-1.5 lg:hidden">
              <div className="gold-panel rounded-lg px-2 py-1.5 text-center">
                <div className="text-[9.5px] text-slate-400">史密奇羁绊</div>
                <div
                  className={`font-mono text-xs font-extrabold ${
                    displayedEvaluation.smeechUnlockReady
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                  }`}
                >
                  {displayedEvaluation.activeNonUniqueCount} / 9
                </div>
              </div>
              <div className="gold-panel rounded-lg px-2 py-1.5 text-center">
                <div className="text-[9.5px] text-slate-400">灵光速度</div>
                <div className="text-xs font-bold text-fuchsia-300">
                  {displayedEvaluation.inspirationsPerRound > 0
                    ? `${displayedEvaluation.inspirationsPerRound}/回合`
                    : `差${Math.max(0, 3 - displayedEvaluation.collabCount)}`}
                </div>
              </div>
              <div className="gold-panel rounded-lg px-2 py-1.5 text-center">
                <div className="text-[9.5px] text-slate-400">爵士增益</div>
                <div className="text-xs font-bold text-cyan-300">
                  {displayedEvaluation.jazzActive
                    ? `+${displayedEvaluation.jazzBonusPct}%`
                    : '未开'}
                </div>
              </div>
            </div>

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

            {/* Desktop 3-Column Team Planner Workspace */}
            <div className="hidden lg:grid gap-3 lg:grid-cols-[255px_minmax(0,1fr)_330px]">
              <TraitPanel
                evaluation={displayedEvaluation}
                unitCount={displayedPlacedUnits.length}
                targetLevel={activeVariant.level}
              />

              <div className="flex min-w-0 flex-col gap-3">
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

                <BoardActionDock
                  variant={activeVariant}
                  onQuickSwapAlt={handleQuickSwapAlt}
                />
              </div>

              <CoachingPanel
                variant={activeVariant}
                evaluation={displayedEvaluation}
                metaStats={metaStats}
              />
            </div>

            {/* Mobile Board-First Workspace */}
            <div className="flex flex-col gap-2.5 lg:hidden">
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

              {/* 4-way mobile panel switcher */}
              <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#0B111E] p-1">
                {[
                  { key: 'guide', label: '运营指挥' },
                  {
                    key: 'traits',
                    label: `羁绊(${displayedEvaluation.activeNonUniqueCount}/9)`,
                  },
                  { key: 'dock', label: '留牌备选' },
                  { key: 'items', label: '装备分配' },
                ].map((t) => {
                  const active = mobilePanel === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setMobilePanel(t.key as typeof mobilePanel)}
                      className={`rounded-lg py-1.5 text-[10.5px] font-bold transition ${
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

              {mobilePanel === 'guide' && (
                <CoachingPanel
                  variant={activeVariant}
                  evaluation={displayedEvaluation}
                  metaStats={metaStats}
                  initialTab="guide"
                  hideTabs
                />
              )}
              {mobilePanel === 'traits' && (
                <TraitPanel
                  evaluation={displayedEvaluation}
                  unitCount={displayedPlacedUnits.length}
                  targetLevel={activeVariant.level}
                />
              )}
              {mobilePanel === 'dock' && (
                <BoardActionDock
                  variant={activeVariant}
                  onQuickSwapAlt={handleQuickSwapAlt}
                />
              )}
              {mobilePanel === 'items' && (
                <CoachingPanel
                  variant={activeVariant}
                  evaluation={displayedEvaluation}
                  metaStats={metaStats}
                  initialTab="items"
                  hideTabs
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
