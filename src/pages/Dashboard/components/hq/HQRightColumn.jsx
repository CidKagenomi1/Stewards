import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../../components/common/Icon.jsx';
import TeamLogo from '../../../../components/common/TeamLogo.jsx';

const PROTOCOL_STEPS = [
  { num: '01', variant: 'green', title: 'Mulai Sesi:', body: 'Klik tombol mulai untuk membuka konsol Race Control live.' },
  { num: '02', variant: 'yellow', title: 'Vonis Insiden:', body: 'Putuskan No Action, +5s, Stop & Go, denda, atau Safety Car.' },
  { num: '03', variant: 'red', title: 'Keselamatan:', body: 'Yellow per sektor, VSC, Safety Car, atau Red Flag saat bahaya.' },
  { num: '04', variant: 'blue', title: 'Pendapatan:', body: 'Bendera finis mencairkan izin sirkuit, tiket, dan pajak regulasi.' },
];

/**
 * Kolom Kanan — Info Liga: Klasemen Top 3 (tab), Berita Paddock, Protokol Race Director.
 */
export default function HQRightColumn({
  season,
  topDrivers = [],
  topConstructors = [],
  newsFeed = [],
}) {
  const [standingsTab, setStandingsTab] = useState('drivers');
  const [showProtocol, setShowProtocol] = useState(false);

  return (
    <div className="rm-hq-col rm-hq-col-right">
      {/* Klasemen Top 3 */}
      <section className="rm-card rm-hq-card">
        <div className="rm-hq-card-head">
          <h2 className="rm-hq-card-title">Klasemen M{season} (Top 3)</h2>
          <Link to="/standings" className="rm-inline-link">
            <span>Lengkap</span>
            <Icon name="arrow-right" size={12} />
          </Link>
        </div>

        <div className="rm-hq-micro-tabs" role="tablist" aria-label="Pilih klasemen">
          <button
            type="button"
            role="tab"
            aria-selected={standingsTab === 'drivers'}
            className={`rm-hq-micro-tab ${standingsTab === 'drivers' ? 'active' : ''}`}
            onClick={() => setStandingsTab('drivers')}
          >
            Pembalap
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={standingsTab === 'constructors'}
            className={`rm-hq-micro-tab ${standingsTab === 'constructors' ? 'active' : ''}`}
            onClick={() => setStandingsTab('constructors')}
          >
            Konstruktor
          </button>
        </div>

        <div className="rm-snap-list">
          {standingsTab === 'drivers'
            ? topDrivers.map((d, idx) => (
                <div key={d.driverId} className="rm-snap-row">
                  <div className="rm-snap-left">
                    <span className={`rm-standings-pos rm-standings-pos--p${idx + 1}`}>
                      {idx + 1}
                    </span>
                    <TeamLogo teamId={d.teamId} teamName={d.teamName} color={d.teamColor} size={22} />
                    <div style={{ minWidth: 0 }}>
                      <div className="rm-snap-name">{d.name}</div>
                      <div className="rm-snap-sub">{d.teamName}</div>
                    </div>
                  </div>
                  <div className="rm-snap-pts">{d.points} PTS</div>
                </div>
              ))
            : topConstructors.map((c, idx) => (
                <div key={c.teamId} className="rm-snap-row">
                  <div className="rm-snap-left">
                    <span className={`rm-standings-pos rm-standings-pos--p${idx + 1}`}>
                      {idx + 1}
                    </span>
                    <TeamLogo teamId={c.teamId} teamName={c.teamName} color={c.color} size={22} />
                    <div style={{ minWidth: 0 }}>
                      <div className="rm-snap-name">{c.teamName}</div>
                      <div className="rm-snap-sub">
                        {c.wins} Menang • {c.podiums} Podium
                      </div>
                    </div>
                  </div>
                  <div className="rm-snap-pts">{c.points} PTS</div>
                </div>
              ))}
        </div>
      </section>

      {/* Berita Paddock */}
      <section className="rm-card rm-hq-card rm-hq-card--grow">
        <div className="rm-hq-card-head">
          <h2 className="rm-hq-card-title">Paddock News</h2>
          <span className="rm-tag rm-tag-info">{newsFeed.length} Berita</span>
        </div>

        <div className="rm-hq-news-list">
          {newsFeed.slice(0, 6).map((item) => (
            <article key={item.id} className="rm-hq-news-item">
              <div className="rm-news-meta">
                <span className="rm-tag rm-tag-warning">{item.category}</span>
                <span className="rm-news-week">Pekan {item.week}</span>
              </div>
              <div className="rm-news-headline">{item.headline}</div>
              <div className="rm-news-body rm-hq-clamp-2">{item.content}</div>
            </article>
          ))}
        </div>
      </section>

      {/* Protokol Race Director (collapsible) */}
      <section className="rm-card rm-hq-card">
        <button
          type="button"
          className="rm-hq-collapse-head"
          onClick={() => setShowProtocol((v) => !v)}
          aria-expanded={showProtocol}
        >
          <h2 className="rm-hq-card-title">Protokol Race Director</h2>
          <Icon name={showProtocol ? 'chevron-up' : 'chevron-down'} size={14} />
        </button>

        {showProtocol && (
          <div className="rm-protocol-list rm-hq-protocol-list">
            {PROTOCOL_STEPS.map((step) => (
              <div key={step.num} className={`rm-protocol-item rm-protocol-item--${step.variant}`}>
                <span className="rm-protocol-num">{step.num}</span>
                <div>
                  <strong>{step.title}</strong> {step.body}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
