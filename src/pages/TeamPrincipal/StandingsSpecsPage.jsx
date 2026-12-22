import React from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import StandingsPage from '../Standings/StandingsPage.jsx';
import CarDriverSpecsPage from '../CarDriverSpecs/CarDriverSpecsPage.jsx';

export default function StandingsSpecsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const sub = searchParams.get('sub') === 'specs' ? 'specs' : 'standings';

  const selectSub = (nextSub) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('sub', nextSub);
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="animate-fadeIn">
      <div className="rm-page-header">
        <div>
          <div className="rm-page-eyebrow">Team Principal · Klasemen &amp; Spek</div>
          <h1 className="rm-page-title">
            <Icon name="trophy" size={22} className="rm-text-red" />
            <span>KLASEMEN &amp; SPEK</span>
          </h1>
          <p className="rm-page-desc">
            Pantau klasemen kejuaraan sekaligus bandingkan spesifikasi mobil dan standar pembalap di seluruh grid.
          </p>
        </div>
      </div>

      <div
        className="rm-thq-tabs"
        role="tablist"
        aria-label="Sub-menu Klasemen dan Spek"
        style={{ marginBottom: '18px' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={sub === 'standings'}
          className={`rm-thq-tab-btn ${sub === 'standings' ? 'active' : ''}`}
          onClick={() => selectSub('standings')}
        >
          <Icon name="trophy" size={14} />
          <span>Klasemen</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sub === 'specs'}
          className={`rm-thq-tab-btn ${sub === 'specs' ? 'active' : ''}`}
          onClick={() => selectSub('specs')}
        >
          <Icon name="car" size={14} />
          <span>Spek &amp; Karakteristik</span>
        </button>
      </div>

      <div role="tabpanel">
        {sub === 'standings' ? (
          <StandingsPage embedded />
        ) : (
          <CarDriverSpecsPage embedded />
        )}
      </div>
    </div>
  );
}
