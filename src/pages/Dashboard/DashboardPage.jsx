import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../store/initialState.js';
import Icon from '../../components/common/Icon.jsx';
import PostRaceSummary from './components/PostRaceSummary.jsx';
import LiveRaceControl from './components/LiveRaceControl.jsx';
import QualifyingPanel from './components/QualifyingPanel.jsx';
import RaceControlHQ from './components/RaceControlHQ.jsx';
import TeamWeekendStrip from './components/TeamWeekendStrip.jsx';
import TeamHQPage from '../TeamHQ/TeamHQPage.jsx';
import '../../styles/dashboard.css';

export default function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    leagueName,
    season,
    calendar,
    currentRoundIndex,
    seasonFinished,
    driverStandings,
    constructorStandings,
    startNextSeason,
    racesCompleted,
    circuits,
    selectedCircuitId,
    selectCircuit,
    raceSetup,
    weekendState,
    setRaceSetup,
    setSessionMode,
    toggleSprintWeekend,
    applyCalendarPreset,
    reorderCalendarRound,
    setCalendarRoundCircuit,
    addCalendarRound,
    removeCalendarRound,
    shuffleUpcomingCalendar,
    liveRace,
    assistantMode,
    autoPauseOnIncident,
    setAssistantMode,
    toggleAutoPauseOnIncident,
    startNextWeekendSession,
    advanceQualifyingPhase,
    skipCurrentSession,
    skipAllThisWeek,
    tickLiveRace,
    setSimSpeed,
    setSafetyCar,
    resumeFromRedFlag,
    callRedFlagFinish,
    resolveLiveIncident,
    exitRaceView,
    togglePauseRace,
    teams,
    managedTeamId,
    setDriverPaceMode,
    setDriverErsMode,
    triggerDriverPushToPass,
    requestDriverPitStop,
    issueTeamOrder,
    resolvePendingFlagProposal,
    dismissFlagProposalNotice,
    newsFeed,
    regulations,
    characteristics,
    rdQueueCount,
    raceControlSuspendedRaces,
  } = useRaceManagerStore(
    useShallow((state) => ({
      leagueName: state.leagueName,
      season: state.season,
      calendar: state.calendar,
      currentRoundIndex: state.currentRoundIndex,
      seasonFinished: state.seasonFinished,
      driverStandings: state.driverStandings,
      constructorStandings: state.constructorStandings,
      startNextSeason: state.startNextSeason,
      racesCompleted: state.racesCompleted,
      circuits: state.circuits,
      selectedCircuitId: state.selectedCircuitId,
      selectCircuit: state.selectCircuit,
      raceSetup: state.raceSetup,
      weekendState: state.weekendState,
      setRaceSetup: state.setRaceSetup,
      setSessionMode: state.setSessionMode,
      toggleSprintWeekend: state.toggleSprintWeekend,
      applyCalendarPreset: state.applyCalendarPreset,
      reorderCalendarRound: state.reorderCalendarRound,
      setCalendarRoundCircuit: state.setCalendarRoundCircuit,
      addCalendarRound: state.addCalendarRound,
      removeCalendarRound: state.removeCalendarRound,
      shuffleUpcomingCalendar: state.shuffleUpcomingCalendar,
      liveRace: state.liveRace,
      assistantMode: state.assistantMode,
      autoPauseOnIncident: state.autoPauseOnIncident,
      setAssistantMode: state.setAssistantMode,
      toggleAutoPauseOnIncident: state.toggleAutoPauseOnIncident,
      startNextWeekendSession: state.startNextWeekendSession,
      advanceQualifyingPhase: state.advanceQualifyingPhase,
      skipCurrentSession: state.skipCurrentSession,
      skipAllThisWeek: state.skipAllThisWeek,
      tickLiveRace: state.tickLiveRace,
      setSimSpeed: state.setSimSpeed,
      setSafetyCar: state.setSafetyCar,
      resumeFromRedFlag: state.resumeFromRedFlag,
      callRedFlagFinish: state.callRedFlagFinish,
      resolveLiveIncident: state.resolveLiveIncident,
      exitRaceView: state.exitRaceView,
      togglePauseRace: state.togglePauseRace,
      teams: state.teams,
      managedTeamId: state.managedTeamId,
      setDriverPaceMode: state.setDriverPaceMode,
      setDriverErsMode: state.setDriverErsMode,
      triggerDriverPushToPass: state.triggerDriverPushToPass,
      requestDriverPitStop: state.requestDriverPitStop,
      issueTeamOrder: state.issueTeamOrder,
      resolvePendingFlagProposal: state.resolvePendingFlagProposal,
      dismissFlagProposalNotice: state.dismissFlagProposalNotice,
      newsFeed: state.newsFeed,
      regulations: state.regulations,
      characteristics: state.characteristics,
      rdQueueCount: (state.teamPrincipalState?.rdQueue || []).length,
      raceControlSuspendedRaces: state.teamPrincipalState?.raceControlSuspendedRaces ?? 0,
    }))
  );

  const selectedCircuit = circuits.find(c => c.id === (raceSetup.circuitId || selectedCircuitId)) || circuits[0];
  const activeTeamsCount = teams.filter(t => t.licenseActive).length;
  const managedTeam = teams.find((t) => t.id === managedTeamId && t.isOwnedByPlayer) || null;
  const hqParam = searchParams.get('hq');
  const activeHqTab = hqParam === 'team' || hqParam === 'race' ? hqParam : (managedTeam ? 'team' : 'race');
  const totalRounds = calendar?.length || 10;
  const currentRoundNum = Math.min((currentRoundIndex ?? 0) + 1, totalRounds);
  const isGridValid =
    activeTeamsCount >= MIN_ACTIVE_GRID_TEAMS && activeTeamsCount <= MAX_ACTIVE_GRID_TEAMS;

  const handleSelectHqTab = (tab) => {
    setSearchParams({ hq: tab }, { replace: true });
  };

  if (liveRace.isFinished && liveRace.podium) {
    return (
      <PostRaceSummary
        liveRace={liveRace}
        onExit={exitRaceView}
        onStartNextSession={startNextWeekendSession}
        onSkipAllWeek={skipAllThisWeek}
      />
    );
  }

  if (liveRace.isRacing) {
    return (
      <LiveRaceControl
        liveRace={liveRace}
        layoutName={raceSetup.layoutName}
        assistantMode={assistantMode}
        autoPauseOnIncident={autoPauseOnIncident}
        setAssistantMode={setAssistantMode}
        toggleAutoPauseOnIncident={toggleAutoPauseOnIncident}
        setSimSpeed={setSimSpeed}
        togglePauseRace={togglePauseRace}
        tickLiveRace={tickLiveRace}
        skipCurrentSession={skipCurrentSession}
        skipAllThisWeek={skipAllThisWeek}
        exitRaceView={exitRaceView}
        setSafetyCar={setSafetyCar}
        resumeFromRedFlag={resumeFromRedFlag}
        callRedFlagFinish={callRedFlagFinish}
        resolveLiveIncident={resolveLiveIncident}
        managedTeam={managedTeam}
        regulations={regulations}
        setDriverPaceMode={setDriverPaceMode}
        setDriverErsMode={setDriverErsMode}
        triggerDriverPushToPass={triggerDriverPushToPass}
        requestDriverPitStop={requestDriverPitStop}
        issueTeamOrder={issueTeamOrder}
        resolvePendingFlagProposal={resolvePendingFlagProposal}
        dismissFlagProposalNotice={dismissFlagProposalNotice}
        raceControlSuspendedRaces={raceControlSuspendedRaces}
      />
    );
  }

  if (weekendState?.activeQualifying) {
    return (
      <QualifyingPanel
        activeQualifying={weekendState.activeQualifying}
        regulations={regulations}
        onAdvancePhase={advanceQualifyingPhase}
        onSkipSession={skipCurrentSession}
        onSkipAllWeek={skipAllThisWeek}
      />
    );
  }

  return (
    <div className="rm-hq-unified animate-fadeIn">
      {/* Integrated HQ Switcher: Team HQ <-> Race Manager HQ */}
      <div className="rm-hq-workspace-bar" role="tablist" aria-label="Navigasi Markas Utama">
        <button
          type="button"
          role="tab"
          aria-selected={activeHqTab === 'team'}
          onClick={() => handleSelectHqTab('team')}
          className={`rm-hq-workspace-tab ${activeHqTab === 'team' ? 'active' : ''}`}
        >
          <span className="rm-hq-workspace-tab-main">
            <Icon name="sliders" size={16} />
            <span>Team HQ</span>
            {rdQueueCount > 0 && <span className="rm-nav-badge">{rdQueueCount}</span>}
          </span>
          <span className="rm-hq-workspace-tab-sub">
            {managedTeam ? managedTeam.name : 'Mode Commissioner'}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeHqTab === 'race'}
          onClick={() => handleSelectHqTab('race')}
          className={`rm-hq-workspace-tab ${activeHqTab === 'race' ? 'active' : ''}`}
        >
          <span className="rm-hq-workspace-tab-main">
            <Icon name="race-control" size={16} />
            <span>Race Manager HQ</span>
          </span>
          <span className="rm-hq-workspace-tab-sub">
            Musim {season} • Seri {currentRoundNum}/{totalRounds}
          </span>
        </button>
      </div>

      {activeHqTab === 'team' ? (
        <div>
          {managedTeam && (
            <TeamWeekendStrip
              season={season}
              calendar={calendar}
              currentRoundIndex={currentRoundIndex}
              seasonFinished={seasonFinished}
              startNextSeason={startNextSeason}
              selectedCircuit={selectedCircuit}
              raceSetup={raceSetup}
              weekendState={weekendState}
              isGridValid={isGridValid}
              startNextWeekendSession={startNextWeekendSession}
              skipCurrentSession={skipCurrentSession}
              skipAllThisWeek={skipAllThisWeek}
            />
          )}
          <TeamHQPage />
        </div>
      ) : (
        <RaceControlHQ
          leagueName={leagueName}
          season={season}
          calendar={calendar}
          currentRoundIndex={currentRoundIndex}
          seasonFinished={seasonFinished}
          driverStandings={driverStandings}
          constructorStandings={constructorStandings}
          startNextSeason={startNextSeason}
          racesCompleted={racesCompleted}
          circuits={circuits}
          selectedCircuit={selectedCircuit}
          circuitsCount={circuits.length}
          selectCircuit={selectCircuit}
          raceSetup={raceSetup}
          weekendState={weekendState}
          setRaceSetup={setRaceSetup}
          setSessionMode={setSessionMode}
          toggleSprintWeekend={toggleSprintWeekend}
          applyCalendarPreset={applyCalendarPreset}
          reorderCalendarRound={reorderCalendarRound}
          setCalendarRoundCircuit={setCalendarRoundCircuit}
          addCalendarRound={addCalendarRound}
          removeCalendarRound={removeCalendarRound}
          shuffleUpcomingCalendar={shuffleUpcomingCalendar}
          startNextWeekendSession={startNextWeekendSession}
          skipCurrentSession={skipCurrentSession}
          skipAllThisWeek={skipAllThisWeek}
          teams={teams}
          activeTeamsCount={activeTeamsCount}
          newsFeed={newsFeed}
          regulations={regulations}
          characteristics={characteristics}
        />
      )}
    </div>
  );
}
