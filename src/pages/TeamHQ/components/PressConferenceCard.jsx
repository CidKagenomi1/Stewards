import React from 'react';
import Icon from '../../../components/common/Icon.jsx';

const PRESS_OPTIONS = [
  {
    key: 'praise',
    title: 'Puji Pembalap & Kru',
    quote: '“Seluruh garasi dan kedua pembalap mengeksekusi rencana dengan luar biasa hari ini.”',
    effects: [
      { label: '+4% Moral', tone: 'pos' },
      { label: '+15K Fans', tone: 'info' },
    ],
  },
  {
    key: 'mind_games',
    title: 'Mind Games ke Rival',
    quote: '“Jika rival mengira ini sudah batas kami, mereka akan terkejut di seri berikutnya.”',
    effects: [
      { label: '+35K Fans', tone: 'info' },
      { label: 'Panaskan Paddock', tone: 'warn' },
    ],
  },
  {
    key: 'fair_play',
    title: 'Komitmen Fair Play',
    quote: '“Kami menghormati regulasi penuh dan siap bersaing secara transparan di lintasan.”',
    effects: [
      { label: '-4% Curiga', tone: 'pos' },
      { label: '+3% Dewan', tone: 'pos' },
    ],
  },
  {
    key: 'no_comment',
    title: 'No Comment',
    quote: '“Tidak ada komentar tambahan hari ini. Fokus kami langsung ke seri berikutnya.”',
    effects: [{ label: 'Tanpa Efek', tone: 'muted' }],
  },
];

function buildReporterQuestion(summary) {
  if (!summary) {
    return '“Bagaimana evaluasi Anda terhadap performa tim di Grand Prix hari ini?”';
  }
  const raceName = summary.raceName || `Seri #${summary.round}`;
  if (summary.caughtGreyReport) {
    return `“Usai temuan scrutineering di ${raceName}, bagaimana Anda menanggapi sorotan legalitas dari rival di paddock?”`;
  }
  if ((summary.crashBill || 0) > 0) {
    return `“Insiden di ${raceName} memicu biaya perbaikan cukup besar. Apa pesan Anda untuk kru dan pembalap?”`;
  }
  if ((summary.boardDelta || 0) >= 3) {
    return `“Hasil solid di ${raceName} langsung menaikkan kepercayaan dewan. Apakah momentum ini bisa dipertahankan?”`;
  }
  if ((summary.boardDelta || 0) < 0) {
    return `“Setelah hasil kurang memuaskan di ${raceName}, apa langkah cepat Anda untuk memulihkan kepercayaan dewan?”`;
  }
  return `“Bagaimana penilaian Anda atas jalannya ${raceName} dan arah strategi tim menuju pekan balap berikutnya?”`;
}

export default function PressConferenceCard({
  lastRaceSummary,
  onSelectChoice,
  variant = 'postrace',
  feedbackText = null,
}) {
  if (!lastRaceSummary || typeof onSelectChoice !== 'function') return null;

  const isPostRace = variant === 'postrace';
  const question = buildReporterQuestion(lastRaceSummary);

  return (
    <section
      className={`rm-press-pen ${isPostRace ? 'rm-press-pen--postrace' : 'rm-work-panel'}`}
      aria-label="Konferensi Pers Pasca-GP"
    >
      <div className="rm-press-pen-head">
        <div>
          <div className="rm-press-pen-kicker">
            <span className="rm-press-pen-dot" aria-hidden="true" />
            <span>MEDIA PEN · SERI #{lastRaceSummary.round}</span>
          </div>
          <h2 className="rm-press-pen-title-main">KONFERENSI PERS PASCA-GP</h2>
        </div>
        <span className="rm-tag rm-tag-info">{lastRaceSummary.raceName}</span>
      </div>

      {feedbackText ? (
        <div className="rm-press-pen-done" role="status">
          <Icon name="check" size={15} className="rm-text-green" />
          <span>{feedbackText}</span>
        </div>
      ) : (
        <>
          <div className="rm-press-pen-quote">
            <span className="rm-press-pen-reporter">Pertanyaan Media</span>
            <p className="rm-press-pen-question">{question}</p>
          </div>

          <div className="rm-press-pen-grid">
            {PRESS_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`rm-press-pen-choice ${opt.key === 'mind_games' ? 'is-edgy' : ''} ${
                  opt.key === 'no_comment' ? 'is-muted' : ''
                }`.trim()}
                onClick={() => onSelectChoice(opt.key)}
              >
                <span className="rm-press-pen-choice-title">{opt.title}</span>
                <span className="rm-press-pen-choice-quote">{opt.quote}</span>
                <span className="rm-press-pen-effects rm-u-tnum">
                  {opt.effects.map((eff) => (
                    <span
                      key={eff.label}
                      className={`rm-press-eff rm-press-eff--${eff.tone}`}
                    >
                      {eff.label}
                    </span>
                  ))}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
