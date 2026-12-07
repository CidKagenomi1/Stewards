import React from 'react';
import emblemSrc from '../../assets/steward-emblem.png';
import wordmarkSrc from '../../assets/steward-wordmark.png';
import fullSrc from '../../assets/steward-full.png';

const TONE_PRESETS = {
  chrome: 'linear-gradient(180deg, #FFFFFF 0%, #D8D8E4 100%)',
  racing: 'linear-gradient(180deg, #FFFFFF 0%, #F3F3F8 54%, #E10600 100%)',
  red: '#E10600',
  gold: 'linear-gradient(180deg, #FFE875 0%, #F5A623 100%)',
  light: '#FFFFFF',
  dark: '#15151E',
};

const ASSET_METRICS = {
  emblem: { src: emblemSrc, ratio: 466 / 512 },
  wordmark: { src: wordmarkSrc, ratio: 512 / 176 },
  full: { src: fullSrc, ratio: 356 / 512 },
};

function resolveToneFill(tone, color) {
  if (color) return color;
  return TONE_PRESETS[tone] || TONE_PRESETS.chrome;
}

function MaskedGraphic({ src, width, height, fill, className = '', style = {} }) {
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{
        display: 'inline-block',
        width: `${width}px`,
        height: `${height}px`,
        flexShrink: 0,
        background: fill,
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        ...style,
      }}
    />
  );
}

/**
 * RMLogo / StewardLogo — Brand Identity Component
 * Uses the transparent STEWARD Race Manager PNG assets with flexible separation
 * (emblem-only, wordmark-only, stacked full, or horizontal lockup) and dynamic coloring.
 */
export function StewardLogo({
  size = 42,
  variant = 'emblem', // 'emblem' | 'icon' | 'logo' | 'wordmark' | 'name' | 'text' | 'full' | 'horizontal'
  tone = 'racing',    // 'chrome' | 'racing' | 'red' | 'gold' | 'light' | 'dark'
  color,
  wordmarkTone = 'chrome',
  wordmarkColor,
  className = '',
  style = {},
}) {
  const normalizedVariant =
    variant === 'icon' || variant === 'logo'
      ? 'emblem'
      : variant === 'name' || variant === 'text'
      ? 'wordmark'
      : variant;

  const primaryFill = resolveToneFill(tone, color);

  if (normalizedVariant === 'horizontal') {
    const emblemHeight = size;
    const emblemWidth = Math.round(emblemHeight * ASSET_METRICS.emblem.ratio);
    const wordmarkHeight = Math.round(size * 0.72);
    const wordmarkWidth = Math.round(wordmarkHeight * ASSET_METRICS.wordmark.ratio);
    const textFill = resolveToneFill(wordmarkTone, wordmarkColor || color);

    return (
      <span
        className={`rm-logo-lockup ${className}`.trim()}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: `${Math.max(6, Math.round(size * 0.24))}px`,
          verticalAlign: 'middle',
          flexShrink: 0,
          ...style,
        }}
        aria-hidden="true"
      >
        <MaskedGraphic
          src={ASSET_METRICS.emblem.src}
          width={emblemWidth}
          height={emblemHeight}
          fill={primaryFill}
          className="rm-logo-mark"
        />
        <MaskedGraphic
          src={ASSET_METRICS.wordmark.src}
          width={wordmarkWidth}
          height={wordmarkHeight}
          fill={textFill}
          className="rm-logo-wordmark"
        />
      </span>
    );
  }

  const metric = ASSET_METRICS[normalizedVariant] || ASSET_METRICS.emblem;
  const height = size;
  const width = Math.round(height * metric.ratio);

  return (
    <MaskedGraphic
      src={metric.src}
      width={width}
      height={height}
      fill={primaryFill}
      className={`rm-logo-mark ${className}`.trim()}
      style={{ verticalAlign: 'middle', ...style }}
    />
  );
}

export default StewardLogo;
