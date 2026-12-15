import React from 'react';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../../store/initialState.js';
import { getGridHeatModifier } from '../../../engine/raceSimulationEngine.js';
import { getWeekendSessions, getSprintLapCount } from '../../../engine/weekendEngine.js';
import HQCommandBar from './hq/HQCommandBar.jsx';
import HQLeftColumn from './hq/HQLeftColumn.jsx';
import HQCenterColumn from './hq/HQCenterColumn.jsx';
import HQRightColumn from './hq/HQRightColumn.jsx';

export default function RaceControlHQ({
  season,
  calendar,
  currentRoundIndex,
  seasonFinished,
  driverStandings,
  constructorStandings,
  startNextSeason,
  circuits = [],
  selectedCircuit,
  circuitsCount,
  selectCircuit,
  raceSetup,
  weekendState,
  setRaceSetup,
  setSessionMode,
  toggleSprintWeekend,
  startNextWeekendSession,
  skipCurrentSession,
  skipAllThisWeek,
  teams,
  activeTeamsCount,
  newsFeed,
  regulations,
  characteristics,
}) {

  const sessionMode = raceSetup?.sessionMode || 'season';
  const isSeasonMode = sessionMode === 'season';
  const isSingleMode = sessionMode === 'single';
  const isTestMode = sessionMode === 'test';

  const totalRounds = calendar?.length || 10;
  const currentRoundNum = Math.min((currentRoundIndex ?? 0) + 1, totalRounds);
  const topDrivers = (driverStandings || []).slice(0, 3);
  const topConstructors = (constructorStandings || []).slice(0, 3);
  const isGridValid =
    activeTeamsCount >= MIN_ACTIVE_GRID_TEAMS && activeTeamsCount <= MAX_ACTIVE_GRID_TEAMS;
  const gridHeat = getGridHeatModifier(activeTeamsCount);

  const activeLayout =
    selectedCircuit?.layouts?.find((l) => l.name === raceSetup.layoutName) ||
    selectedCircuit?.layouts?.[0] || {
      name: 'Grand Prix Circuit',
      lengthKm: selectedCircuit?.lengthKm || 5.5,
      laps: 53,
    };
  const fullLayoutLaps = activeLayout?.laps || 53;
  const layoutKm = activeLayout?.lengthKm || selectedCircuit?.lengthKm || 5.5;
  const totalRaceKm = (layoutKm * (raceSetup.totalLaps || fullLayoutLaps)).toFixed(1);
  const raceDistancePct = raceSetup.raceDistancePct ?? 100;

  const isSprintWeekend = Boolean(raceSetup.sprintRace) && !isTestMode;
  const sprintLaps = getSprintLapCount(raceSetup?.totalLaps || fullLayoutLaps);
  const sessions =
    Array.isArray(weekendState?.sessions) && weekendState.sessions.length > 0
      ? weekendState.sessions
      : getWeekendSessions(isSprintWeekend);
  const currentStepIndex = Math.min(weekendState?.currentStepIndex ?? 0, sessions.length - 1);
  const currentSessionKey = isTestMode ? 'race' : sessions[currentStepIndex] || 'race';
  const weekendInProgress =
    !isTestMode && (currentStepIndex > 0 || Boolean(weekendState?.activeQualifying));

  const qualiResult = weekendState?.qualifyingResult || null;
  const sprintQualiResult = weekendState?.sprintQualifyingResult || null;
  const sprintResult = weekendState?.sprintResult || null;
  const previewGrid = qualiResult?.finalGrid || sprintQualiResult?.finalGrid || null;

  const primaryCtaLabel = isTestMode
    ? 'MULAI TEST SESSION'
    : currentSessionKey === 'sprint_qualifying'
    ? 'MULAI SPRINT SHOOTOUT (SQ1–SQ3)'
    : currentSessionKey === 'sprint_race'
    ? `MULAI SPRINT RACE (${sprintLaps} LAPS)`
    : currentSessionKey === 'qualifying'
    ? 'MULAI QUALIFYING (Q1–Q3)'
    : isSingleMode
    ? 'MULAI SINGLE RACE'
    : 'MULAI BALAPAN (START GRAND PRIX)';

  return (
    <div className="rm-hq-shell animate-fadeIn">
      <HQCommandBar
        sessionMode={sessionMode}
        setSessionMode={setSessionMode}
        isGridValid={isGridValid}
        activeTeamsCount={activeTeamsCount}
        gridHeat={gridHeat}
        season={season}
        currentRoundNum={currentRoundNum}
        totalRounds={totalRounds}
      />

      <div className="rm-hq-3col">
        <HQLeftColumn
          isSeasonMode={isSeasonMode}
          isTestMode={isTestMode}
          circuits={circuits}
          circuitsCount={circuitsCount}
          selectedCircuit={selectedCircuit}
          selectCircuit={selectCircuit}
          raceSetup={raceSetup}
          setRaceSetup={setRaceSetup}
          toggleSprintWeekend={toggleSprintWeekend}
          weekendInProgress={weekendInProgress}
          sprintLaps={sprintLaps}
          fullLayoutLaps={fullLayoutLaps}
          totalRaceKm={totalRaceKm}
          raceDistancePct={raceDistancePct}
          regulations={regulations}
          characteristics={characteristics}
          teams={teams}
          activeTeamsCount={activeTeamsCount}
        />

        <HQCenterColumn
          isSeasonMode={isSeasonMode}
          isSingleMode={isSingleMode}
          isTestMode={isTestMode}
          seasonFinished={seasonFinished}
          season={season}
          totalRounds={totalRounds}
          currentRoundNum={currentRoundNum}
          driverChamp={topDrivers[0]}
          constructorChamp={topConstructors[0]}
          startNextSeason={startNextSeason}
          selectedCircuit={selectedCircuit}
          circuitsCount={circuitsCount}
          raceSetup={raceSetup}
          totalRaceKm={totalRaceKm}
          isGridValid={isGridValid}
          activeTeamsCount={activeTeamsCount}
          primaryCtaLabel={primaryCtaLabel}
          onPrimaryStart={() => startNextWeekendSession?.()}
          skipCurrentSession={skipCurrentSession}
          skipAllThisWeek={skipAllThisWeek}
          isSprintWeekend={isSprintWeekend}
          sprintLaps={sprintLaps}
          sessions={sessions}
          currentStepIndex={currentStepIndex}
          regulations={regulations}
          qualiResult={qualiResult}
          sprintQualiResult={sprintQualiResult}
          sprintResult={sprintResult}
          previewGrid={previewGrid}
        />

        <HQRightColumn
          season={season}
          topDrivers={topDrivers}
          topConstructors={topConstructors}
          newsFeed={newsFeed || []}
        />
      </div>
    </div>
  );
}
