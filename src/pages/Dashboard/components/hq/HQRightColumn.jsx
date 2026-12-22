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
 * Panel Paddock News (kanan atas workspace, berbagi baris dengan Setup Cepat).
 */
export default function HQRightColumn({ newsFeed = [] }) {
  return (
    <section className="rm-rc-panel rm-rc-news-panel">
      <div className="rm-rc-panel-head">
        <h2 className="rm-rc-panel-title">Paddock News</h2>
        <span className="rm-rc-count-pill">{newsFeed.length} Berita</span>
      </div>

      <div className="rm-rc-news-list">
        {newsFeed.slice(0, 6).map((item) => (
          <article key={item.id} className="rm-rc-news-item">
            <div className="rm-rc-news-meta">
              <span className="rm-rc-news-cat">{item.category}</span>
              <span className="rm-rc-news-week">Pekan {item.week}</span>
            </div>
            <div className="rm-rc-news-headline">{item.headline}</div>
            <div className="rm-rc-news-body">{item.content}</div>
          </article>
        ))}
      </div>
    </section>
  );
}

/**
 * Baris penuh di bawah Setup Cepat + Paddock News:
 * Klasemen Top 3 melebar 3 kolom + Protokol Race Director (collapsible).
 */
export function HQStandingsBand({
  season,
  topDrivers = [],
  topConstructors = [],
}) {
  const [standingsTab, setStandingsTab] = useState('drivers');
  const [showProtocol, setShowProtocol] = useState(false);

  return (
    <>
      <section className="rm-rc-panel">
        <div className="rm-rc-panel-head rm-rc-panel-head--wrap">
          <h2 className="rm-rc-panel-title">Klasemen M{season}</h2>
          <div className="rm-rc-panel-head-actions">
            <div
              className="rm-rc-micro-tabs rm-rc-micro-tabs--inline"
              role="tablist"
              aria-label="Pilih klasemen"
            >
              <button
                type="button"
                role="tab"
                aria-selected={standingsTab === 'drivers'}
                className={`rm-rc-micro-tab ${standingsTab === 'drivers' ? 'active' : ''}`}
                onClick={() => setStandingsTab('drivers')}
              >
                Pembalap
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={standingsTab === 'constructors'}
                className={`rm-rc-micro-tab ${standingsTab === 'constructors' ? 'active' : ''}`}
                onClick={() => setStandingsTab('constructors')}
              >
                Konstruktor
              </button>
            </div>
            <Link to="/standings" className="rm-rc-inline-link">
              <span>Lengkap</span>
              <Icon name="arrow-right" size={12} />
            </Link>
          </div>
        </div>

        <div className="rm-rc-snap-list rm-rc-snap-list--wide">
          {standingsTab === 'drivers'
            ? topDrivers.map((d, idx) => (
                <div key={d.driverId} className="rm-rc-snap-row">
                  <div className="rm-rc-snap-left">
                    <span className={`rm-rc-pos rm-rc-pos--p${idx + 1}`}>
                      {idx + 1}
                    </span>
                    <TeamLogo teamId={d.teamId} teamName={d.teamName} color={d.teamColor} size={24} />
                    <div className="rm-rc-snap-info">
                      <div className="rm-rc-snap-name">{d.name}</div>
                      <div className="rm-rc-snap-sub">{d.teamName}</div>
                    </div>
                  </div>
                  <div className="rm-rc-snap-pts">{d.points} PTS</div>
                </div>
              ))
            : topConstructors.map((c, idx) => (
                <div key={c.teamId} className="rm-rc-snap-row">
                  <div className="rm-rc-snap-left">
                    <span className={`rm-rc-pos rm-rc-pos--p${idx + 1}`}>
                      {idx + 1}
                    </span>
                    <TeamLogo teamId={c.teamId} teamName={c.teamName} color={c.color} size={24} />
                    <div className="rm-rc-snap-info">
                      <div className="rm-rc-snap-name">{c.teamName}</div>
                      <div className="rm-rc-snap-sub">
                        {c.wins} Menang · {c.podiums} Podium
                      </div>
                    </div>
                  </div>
                  <div className="rm-rc-snap-pts">{c.points} PTS</div>
                </div>
              ))}
        </div>
      </section>

      <section className="rm-rc-panel">
        <button
          type="button"
          className="rm-rc-collapse-head"
          onClick={() => setShowProtocol((v) => !v)}
          aria-expanded={showProtocol}
        >
          <h2 className="rm-rc-panel-title">Protokol Race Director</h2>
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
    </>
  );
}
