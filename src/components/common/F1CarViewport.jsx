import { useEffect, useRef } from 'react';
import { mountF1Viewer } from '../../three/mountF1Viewer.js';

export function F1CarViewport({
  config,
  focusKey,
  forceXray,
  className = '',
  style,
}) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const initialPropsRef = useRef({ config, focusKey, forceXray });

  useEffect(() => {
    if (!containerRef.current) return;
    const { config: initCfg, focusKey: initFocus, forceXray: initXray } = initialPropsRef.current;
    viewerRef.current = mountF1Viewer(containerRef.current, initCfg, initFocus, initXray);

    return () => {
      viewerRef.current?.dispose();
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    viewerRef.current?.update(config, focusKey, forceXray);
  }, [config, focusKey, forceXray]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: '100%',
        height: '280px',
        position: 'relative',
        ...style,
      }}
    />
  );
}

export default F1CarViewport;
