import React from 'react';

const TONE_META = {
  success: { mod: 'rm-diag-card--success', tagClass: 'rm-tag-success' },
  info: { mod: 'rm-diag-card--info', tagClass: 'rm-tag-info' },
  warning: { mod: 'rm-diag-card--warning', tagClass: 'rm-tag-warning' },
  danger: { mod: 'rm-diag-card--danger', tagClass: 'rm-tag-danger' },
  neutral: { mod: 'rm-diag-card--neutral', tagClass: 'rm-tag-info' },
};

const DEPT_PILLS = [
  { key: 'engine', label: 'Mesin' },
  { key: 'aero', label: 'Aero' },
  { key: 'chassis', label: 'Sasis' },
  { key: 'reliability', label: 'Reliabilitas' },
];

/**
 * Renders a Chief Engineer Innovation Verdict & 4-department cross-impact summary.
 */
export default function DesignDiagnosisCard({ diagnosis, healthAudit = null, compact = false }) {
  if (!diagnosis) return null;
  const meta = TONE_META[diagnosis.tone] || TONE_META.neutral;
  const deltas = diagnosis.statDeltas || {};
  const systemDelta = diagnosis.systemDelta ?? 0;
  const synergyProfile = diagnosis.draftEval?.synergyProfile;
  const activeSynergies = synergyProfile?.activeSynergies || [];

  if (compact) {
    return (
      <div className={`rm-diag-card rm-diag-card--compact ${meta.mod}`}>
        <div className="rm-diag-head-row">
          <span className={`rm-tag ${meta.tagClass} rm-diag-tag-sm`}>
            {diagnosis.title}
          </span>
          <div className="rm-diag-delta-row rm-u-tnum">
            {DEPT_PILLS.map((p) => {
              const d = deltas[p.key] ?? 0;
              if (d === 0) return null;
              return (
                <span key={p.key} className={`rm-diag-delta-pill ${d > 0 ? 'rm-text-green' : 'rm-text-red'}`}>
                  {p.label} {d > 0 ? `+${d}` : d}
                </span>
              );
            })}
            {systemDelta !== 0 && (
              <span className={`rm-diag-delta-pill ${systemDelta > 0 ? 'rm-text-green' : 'rm-text-red'}`}>
                Sistem {systemDelta > 0 ? `+${systemDelta}` : systemDelta}
              </span>
            )}
            {Object.values(deltas).every((d) => d === 0) && systemDelta === 0 && (
              <span className="rm-diag-muted">Rating Utama Netral</span>
            )}
          </div>
        </div>
        {(diagnosis.warnings[0] || diagnosis.positives[0]) && (
          <div className="rm-diag-compact-note">
            {diagnosis.warnings[0] || diagnosis.positives[0]}
          </div>
        )}
        {diagnosis.recommendations[0] && (
          <div className="rm-diag-compact-rec">
            Saran: {diagnosis.recommendations[0]}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rm-diag-stack">
      <div className={`rm-diag-card ${meta.mod}`}>
        <div className="rm-diag-head-row">
          <div>
            <div className="rm-diag-kicker">
              Evaluasi Kepala Teknisi (Innovation Verdict)
            </div>
            <div className="rm-diag-summary">
              {diagnosis.summary}
            </div>
          </div>
          <span className={`rm-tag ${meta.tagClass} rm-diag-tag-md`}>
            {diagnosis.title}
          </span>
        </div>

        {/* 4-Department Cross Impact */}
        <div className="rm-diag-tiles-grid">
          {DEPT_PILLS.map((p) => {
            const cur = diagnosis.currentEval?.dominantStats?.[p.key] ?? 0;
            const nxt = diagnosis.draftEval?.dominantStats?.[p.key] ?? cur;
            const d = deltas[p.key] ?? 0;
            return (
              <div key={p.key} className="rm-work-panel-elevated rm-diag-tile">
                <div className="rm-diag-tile-label">{p.label}</div>
                <div className="rm-diag-tile-val rm-u-tnum">
                  {cur} → {nxt}{' '}
                  {d !== 0 && (
                    <span className={d > 0 ? 'rm-text-green' : 'rm-text-red'}>
                      ({d > 0 ? `+${d}` : d})
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {systemDelta !== 0 && (
            <div className="rm-work-panel-elevated rm-diag-tile rm-diag-tile--system">
              <div className="rm-diag-tile-label">Sistem ECU</div>
              <div className="rm-diag-tile-val rm-u-tnum">
                {diagnosis.currentEval?.systemTelemetry?.systemRating ?? 0} →{' '}
                {diagnosis.draftEval?.systemTelemetry?.systemRating ?? 0}{' '}
                <span className={systemDelta > 0 ? 'rm-text-green' : 'rm-text-red'}>
                  ({systemDelta > 0 ? `+${systemDelta}` : systemDelta})
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Active Archetype & Creative Synergies */}
        {synergyProfile && (
          <div className="rm-diag-synergy-row">
            <span className="rm-tag rm-tag-purple rm-diag-tag-sm">
              Arketipe: {synergyProfile.archetype}
            </span>
            {activeSynergies.map((syn) => (
              <span
                key={syn.id}
                className="rm-tag rm-tag-success rm-diag-tag-sm"
                title={syn.desc}
              >
                Sinergi: {syn.label}
              </span>
            ))}
          </div>
        )}

        {/* Positives / Warnings / Recommendations */}
        {(diagnosis.positives.length > 0 ||
          diagnosis.warnings.length > 0 ||
          diagnosis.recommendations.length > 0) && (
          <div className="rm-diag-list">
            {diagnosis.positives.map((msg, idx) => (
              <div key={`pos_${idx}`} className="rm-text-green">
                + {msg}
              </div>
            ))}
            {diagnosis.warnings.map((msg, idx) => (
              <div key={`warn_${idx}`} className="rm-text-yellow">
                ! {msg}
              </div>
            ))}
            {diagnosis.recommendations.map((msg, idx) => (
              <div key={`rec_${idx}`} className="rm-text-blue">
                &rarr; Rekomendasi: {msg}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Existing Bottleneck Audit when relevant */}
      {healthAudit && healthAudit.issues.length > 0 && (
        <div className="rm-work-panel-elevated rm-diag-audit">
          <div className="rm-diag-head-row">
            <strong className="rm-diag-kicker">
              Audit Kesehatan Desain Mobil Saat Ini (Skor Teknis: {healthAudit.healthScore}/100)
            </strong>
            <span className="rm-tag rm-tag-warning">{healthAudit.issues.length} Catatan Aktif</span>
          </div>
          {healthAudit.issues.map((issue) => (
            <div key={issue.id} className="rm-diag-audit-item">
              <strong className="rm-diag-audit-title">{issue.title}:</strong> {issue.detail}{' '}
              <span className="rm-text-blue">{issue.recommendation}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
