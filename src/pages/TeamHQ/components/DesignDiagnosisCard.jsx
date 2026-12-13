import React from 'react';

const TONE_STYLES = {
  success: {
    border: 'var(--clr-status-green)',
    bg: 'rgba(34, 197, 94, 0.1)',
    tagClass: 'rm-tag-success',
  },
  info: {
    border: 'var(--clr-status-blue)',
    bg: 'rgba(56, 189, 248, 0.1)',
    tagClass: 'rm-tag-info',
  },
  warning: {
    border: 'var(--clr-status-yellow)',
    bg: 'rgba(234, 179, 8, 0.12)',
    tagClass: 'rm-tag-warning',
  },
  danger: {
    border: 'var(--clr-status-red)',
    bg: 'rgba(239, 68, 68, 0.12)',
    tagClass: 'rm-tag-danger',
  },
  neutral: {
    border: 'var(--clr-border-subtle)',
    bg: 'var(--clr-bg-elevated)',
    tagClass: 'rm-tag-info',
  },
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
  const style = TONE_STYLES[diagnosis.tone] || TONE_STYLES.neutral;
  const deltas = diagnosis.statDeltas || {};
  const systemDelta = diagnosis.systemDelta ?? 0;
  const synergyProfile = diagnosis.draftEval?.synergyProfile;
  const activeSynergies = synergyProfile?.activeSynergies || [];

  if (compact) {
    return (
      <div
        style={{
          background: style.bg,
          border: `1px solid ${style.border}`,
          borderRadius: 'var(--rm-radius-sharp)',
          padding: '8px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
          <span className={`rm-tag ${style.tagClass}`} style={{ fontSize: '10px' }}>
            {diagnosis.title}
          </span>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '10px', fontFeatureSettings: "'tnum' 1" }}>
            {DEPT_PILLS.map((p) => {
              const d = deltas[p.key] ?? 0;
              if (d === 0) return null;
              return (
                <span key={p.key} className={d > 0 ? 'rm-text-green' : 'rm-text-red'} style={{ fontWeight: 700 }}>
                  {p.label} {d > 0 ? `+${d}` : d}
                </span>
              );
            })}
            {systemDelta !== 0 && (
              <span className={systemDelta > 0 ? 'rm-text-green' : 'rm-text-red'} style={{ fontWeight: 700 }}>
                Sistem {systemDelta > 0 ? `+${systemDelta}` : systemDelta}
              </span>
            )}
            {Object.values(deltas).every((d) => d === 0) && systemDelta === 0 && (
              <span style={{ color: 'var(--clr-text-muted)' }}>Rating Utama Netral</span>
            )}
          </div>
        </div>
        {(diagnosis.warnings[0] || diagnosis.positives[0]) && (
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', lineHeight: 1.35 }}>
            {diagnosis.warnings[0] || diagnosis.positives[0]}
          </div>
        )}
        {diagnosis.recommendations[0] && (
          <div style={{ fontSize: '10px', color: 'var(--clr-status-blue)', lineHeight: 1.35 }}>
            Saran: {diagnosis.recommendations[0]}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div
        style={{
          background: style.bg,
          border: `1px solid ${style.border}`,
          borderRadius: 'var(--rm-radius-sharp)',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
              Evaluasi Kepala Teknisi (Innovation Verdict)
            </div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)', marginTop: '2px' }}>
              {diagnosis.summary}
            </div>
          </div>
          <span className={`rm-tag ${style.tagClass}`} style={{ fontSize: '11px' }}>
            {diagnosis.title}
          </span>
        </div>

        {/* 4-Department Cross Impact */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))', gap: '6px' }}>
          {DEPT_PILLS.map((p) => {
            const cur = diagnosis.currentEval?.dominantStats?.[p.key] ?? 0;
            const nxt = diagnosis.draftEval?.dominantStats?.[p.key] ?? cur;
            const d = deltas[p.key] ?? 0;
            return (
              <div
                key={p.key}
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: '1px solid var(--clr-border-subtle)',
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '6px 8px',
                  fontSize: '11px',
                }}
              >
                <div style={{ color: 'var(--clr-text-muted)', fontWeight: 700 }}>{p.label}</div>
                <div style={{ fontWeight: 800, color: 'var(--clr-heading)', fontFeatureSettings: "'tnum' 1" }}>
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
            <div
              style={{
                background: 'var(--clr-bg-elevated)',
                border: '1px solid var(--clr-status-blue)',
                borderRadius: 'var(--rm-radius-sharp)',
                padding: '6px 8px',
                fontSize: '11px',
              }}
            >
              <div style={{ color: 'var(--clr-text-muted)', fontWeight: 700 }}>Sistem ECU</div>
              <div style={{ fontWeight: 800, color: 'var(--clr-heading)', fontFeatureSettings: "'tnum' 1" }}>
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
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="rm-tag rm-tag-purple" style={{ fontSize: '10px' }}>
              Arketipe: {synergyProfile.archetype}
            </span>
            {activeSynergies.map((syn) => (
              <span
                key={syn.id}
                className="rm-tag rm-tag-success"
                title={syn.desc}
                style={{ fontSize: '10px' }}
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', lineHeight: 1.45 }}>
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
        <div
          style={{
            background: 'var(--clr-bg-elevated)',
            border: '1px solid var(--clr-border-subtle)',
            borderRadius: 'var(--rm-radius-sharp)',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
              Audit Kesehatan Desain Mobil Saat Ini (Skor Teknis: {healthAudit.healthScore}/100)
            </strong>
            <span className="rm-tag rm-tag-warning">{healthAudit.issues.length} Catatan Aktif</span>
          </div>
          {healthAudit.issues.map((issue) => (
            <div key={issue.id} style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', lineHeight: 1.4 }}>
              <strong style={{ color: 'var(--clr-heading)' }}>{issue.title}:</strong> {issue.detail}{' '}
              <span className="rm-text-blue">{issue.recommendation}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
