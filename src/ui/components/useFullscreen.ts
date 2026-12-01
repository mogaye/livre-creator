import { useCallback, useEffect, useState } from 'react';
import {
  exitNativeFullscreen,
  getActiveFullscreenElement,
  toggleNativeFullscreen,
} from '../../core/editorial/fullscreen';

export function useFullscreen(onFeedback?: (msg: string) => void) {
  const [nativeActive, setNativeActive] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(getActiveFullscreenElement(document)) : false
  );
  const [immersiveFallback, setImmersiveFallback] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => {
      const isFs = Boolean(getActiveFullscreenElement(document));
      setNativeActive(isFs);
      if (isFs) setImmersiveFallback(false);
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const isFullscreen = nativeActive || immersiveFallback;

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return;
    if (immersiveFallback && !nativeActive) {
      setImmersiveFallback(false);
      onFeedback?.('Mode plein écran désactivé');
      return;
    }

    if (nativeActive) {
      await exitNativeFullscreen(document);
      setNativeActive(false);
      setImmersiveFallback(false);
      return;
    }

    const res = await toggleNativeFullscreen(document);
    if (res.method === 'native' && res.active) {
      setNativeActive(true);
      setImmersiveFallback(false);
    } else if (res.active) {
      setImmersiveFallback(true);
      onFeedback?.('Mode sans barre activé (plein écran navigateur bloqué par le cadre d’aperçu — ouvrez le lien direct pour masquer la barre d’adresse)');
    }
  }, [immersiveFallback, nativeActive, onFeedback]);

  return {
    isFullscreen,
    nativeActive,
    immersiveFallback,
    toggleFullscreen,
  };
}
