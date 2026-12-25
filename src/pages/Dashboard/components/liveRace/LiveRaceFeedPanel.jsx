import React, { useMemo } from 'react';

const RADIO_ITEM_MODIFIER = {
  DRAMA: 'rm-radio-item--drama',
  CRASH: 'rm-radio-item--crash',
  MECHANICAL: 'rm-radio-item--mech',
};

const RADIO_TAG_CLASS = {
  OVERTAKE: 'rm-tag-success',
  CUACA: 'rm-tag-info',
  'TEAM RADIO': 'rm-tag-info',
  PIT_WALL: 'rm-tag-info',
  DEPUTY: 'rm-tag-info',
  INCIDENT: 'rm-tag-warning',
  MECHANICAL: 'rm-tag-warning',
  SAFETY: 'rm-tag-danger',
  CRASH: 'rm-tag-danger',
  DSQ: 'rm-tag-danger',
  DRAMA: 'rm-tag-purple',
};

const ALL_TEAM_RADIO_CATEGORIES = new Set(['CRASH', 'MECHANICAL', 'DSQ']);
const RACE_INCIDENT_CATEGORIES = new Set([
  'DRAMA',
  'OVERTAKE',
  'INCIDENT',
  'SAFETY',
  'CUACA',
  'DEPUTY',
]);
const RC_RADIO_CATEGORIES = new Set(['TEAM RADIO', 'PIT_WALL', 'DEPUTY']);

function RadioEntryCard({ entry }) {
  const itemMod = RADIO_ITEM_MODIFIER[entry.category] || '';
  const tagCls = RADIO_TAG_CLASS[entry.category] || 'rm-tag-warning';

  return (
    <div className={`rm-radio-item ${itemMod}`.trim()}>
      <div className="rm-radio-item-head">
        <span className={`rm-tag ${tagCls}`}>{entry.category}</span>
        <span className="rm-news-week">Lap {entry.lap}</span>
      </div>
      <div className="rm-radio-item-text">{entry.text}</div>
    </div>
  );
}

export default function LiveRaceFeedPanel({
  rightLogTab,
  setRightLogTab,
  radioFeed = [],
  pitStopHistory = [],
  incidentHistory = [],
  managedTeam = null,
  drivers = [],
}) {
  const teamRadioFeed = useMemo(() => {
    if (!managedTeam) {
      return radioFeed.filter((entry) => RC_RADIO_CATEGORIES.has(entry.category));
    }

    const keywords = [];
    if (managedTeam.name) {
      keywords.push(managedTeam.name.toLowerCase());
    }
    for (const d of drivers) {
      if (d.teamId === managedTeam.id && d.name) {
        keywords.push(d.name.toLowerCase());
      }
    }

    return radioFeed.filter((entry) => {
      if (entry.category === 'PIT_WALL' || entry.category === 'TEAM RADIO') {
        return true;
      }
      const textLower = String(entry.text || '').toLowerCase();
      return keywords.some((kw) => kw && textLower.includes(kw));
    });
  }, [radioFeed, managedTeam, drivers]);

  const allTeamFeed = useMemo(() => {
    const pitItems = pitStopHistory.map((pit, idx) => ({
      kind: 'pit',
      id: `pit_${pit.id ?? idx}`,
      lap: Number(pit.lap) || 0,
      order: idx,
      pit,
    }));
    const radioItems = radioFeed
      .filter((entry) => ALL_TEAM_RADIO_CATEGORIES.has(entry.category))
      .map((entry, idx) => ({
        kind: 'radio',
        id: `rad_${entry.id ?? idx}`,
        lap: Number(entry.lap) || 0,
        order: pitItems.length + idx,
        entry,
      }));

    return [...pitItems, ...radioItems].sort((a, b) => {
      if (b.lap !== a.lap) return b.lap - a.lap;
      return a.order - b.order;
    });
  }, [pitStopHistory, radioFeed]);

  const raceIncidentFeed = useMemo(
    () => radioFeed.filter((entry) => RACE_INCIDENT_CATEGORIES.has(entry.category)),
    [radioFeed]
  );

  return (
    <div className="rm-work-panel rm-live-feed-card">
      <div className="rm-right-tabs" role="tablist" aria-label="Panel log race control">
        <button
          type="button"
          role="tab"
          aria-selected={rightLogTab === 'team_radio'}
          onClick={() => setRightLogTab('team_radio')}
          className={`rm-right-tab-btn ${rightLogTab === 'team_radio' ? 'active' : ''}`}
        >
          Team Live Radio ({teamRadioFeed.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={rightLogTab === 'all_team'}
          onClick={() => setRightLogTab('all_team')}
          title="Ganti ban & crash semua tim"
          className={`rm-right-tab-btn ${rightLogTab === 'all_team' ? 'active' : ''}`}
        >
          All Team ({allTeamFeed.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={rightLogTab === 'incidents'}
          onClick={() => setRightLogTab('incidents')}
          title="Drama, overtake, insiden, & cuaca"
          className={`rm-right-tab-btn ${rightLogTab === 'incidents' ? 'active' : ''}`}
        >
          Live Race Insiden ({raceIncidentFeed.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={rightLogTab === 'stewards'}
          onClick={() => setRightLogTab('stewards')}
          className={`rm-right-tab-btn ${rightLogTab === 'stewards' ? 'active' : ''}`}
        >
          Steward ({incidentHistory.length})
        </button>
      </div>

      {rightLogTab === 'team_radio' && (
        teamRadioFeed.length === 0 ? (
          <div className="rm-track-clear-sub">Belum ada transmisi radio tim Anda.</div>
        ) : (
          <div className="rm-radio-feed">
            {teamRadioFeed.slice(0, 20).map((entry) => (
              <RadioEntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )
      )}

      {rightLogTab === 'all_team' && (
        allTeamFeed.length === 0 ? (
          <div className="rm-track-clear-sub">Belum ada aktivitas ganti ban atau crash.</div>
        ) : (
          <div className="rm-radio-feed">
            {allTeamFeed.slice(0, 20).map((item) => {
              if (item.kind === 'pit') {
                const { pit } = item;
                return (
                  <div key={item.id} className="rm-pit-log-row">
                    <div className="rm-pit-log-left">
                      <span className="rm-livery-bar" style={{ background: pit.teamColor }} />
                      <div>
                        <div className="rm-pit-log-driver">
                          Lap {pit.lap}: {pit.driverName}
                        </div>
                        <div className="rm-pit-log-meta">
                          {pit.fromTyre} → <strong>{pit.toTyre}</strong> • {pit.reason}
                        </div>
                      </div>
                    </div>
                    <span className="rm-pit-pill">+{pit.pitLossSec}s</span>
                  </div>
                );
              }
              return <RadioEntryCard key={item.id} entry={item.entry} />;
            })}
          </div>
        )
      )}

      {rightLogTab === 'incidents' && (
        raceIncidentFeed.length === 0 ? (
          <div className="rm-track-clear-sub">Menunggu insiden, drama, atau overtake di lintasan…</div>
        ) : (
          <div className="rm-radio-feed">
            {raceIncidentFeed.slice(0, 20).map((entry) => (
              <RadioEntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )
      )}

      {rightLogTab === 'stewards' && (
        incidentHistory.length === 0 ? (
          <div className="rm-track-clear-sub">Belum ada putusan insiden di seri ini.</div>
        ) : (
          <div className="rm-log-list">
            {incidentHistory.map((item, idx) => (
              <div key={idx} className="rm-log-item">
                <div className="rm-log-item-title">
                  Lap {item.lap}: {item.title}
                </div>
                <div className="rm-log-item-desc">{item.decisionLog}</div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
