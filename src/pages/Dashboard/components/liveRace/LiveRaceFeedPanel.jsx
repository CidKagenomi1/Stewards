import React from 'react';

const RADIO_ITEM_MODIFIER = {
  DRAMA: 'rm-radio-item--drama',
  CRASH: 'rm-radio-item--crash',
  MECHANICAL: 'rm-radio-item--mech',
};

const RADIO_TAG_CLASS = {
  OVERTAKE: 'rm-tag-success',
  CUACA: 'rm-tag-info',
  'TEAM RADIO': 'rm-tag-info',
  SAFETY: 'rm-tag-danger',
  CRASH: 'rm-tag-danger',
  DRAMA: 'rm-tag-purple',
};

export default function LiveRaceFeedPanel({
  rightLogTab,
  setRightLogTab,
  radioFeed = [],
  pitStopHistory = [],
  incidentHistory = [],
}) {
  return (
    <div className="rm-card rm-live-feed-card">
      <div className="rm-right-tabs" role="tablist" aria-label="Panel log race control">
        <button
          type="button"
          role="tab"
          aria-selected={rightLogTab === 'radio'}
          onClick={() => setRightLogTab('radio')}
          className={`rm-right-tab-btn ${rightLogTab === 'radio' ? 'active' : ''}`}
        >
          Live Radio &amp; Duel ({radioFeed.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={rightLogTab === 'pit'}
          onClick={() => setRightLogTab('pit')}
          className={`rm-right-tab-btn ${rightLogTab === 'pit' ? 'active' : ''}`}
        >
          Pit Lane ({pitStopHistory.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={rightLogTab === 'stewards'}
          onClick={() => setRightLogTab('stewards')}
          className={`rm-right-tab-btn ${rightLogTab === 'stewards' ? 'active' : ''}`}
        >
          Stewards ({incidentHistory.length})
        </button>
      </div>

      {rightLogTab === 'radio' && (
        radioFeed.length === 0 ? (
          <div className="rm-track-clear-sub">Menunggu transmisi radio lintasan…</div>
        ) : (
          <div className="rm-radio-feed">
            {radioFeed.slice(0, 16).map((entry) => {
              const itemMod = RADIO_ITEM_MODIFIER[entry.category] || '';
              const tagCls = RADIO_TAG_CLASS[entry.category] || 'rm-tag-warning';

              return (
                <div key={entry.id} className={`rm-radio-item ${itemMod}`.trim()}>
                  <div className="rm-radio-item-head">
                    <span className={`rm-tag ${tagCls}`}>{entry.category}</span>
                    <span className="rm-news-week">Lap {entry.lap}</span>
                  </div>
                  <div className="rm-radio-item-text">{entry.text}</div>
                </div>
              );
            })}
          </div>
        )
      )}

      {rightLogTab === 'pit' && (
        pitStopHistory.length === 0 ? (
          <div className="rm-track-clear-sub">Belum ada mobil yang masuk pit stop.</div>
        ) : (
          <div className="rm-pit-log">
            {pitStopHistory.slice(0, 12).map((pit) => (
              <div key={pit.id} className="rm-pit-log-row">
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
