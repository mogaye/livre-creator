export interface FullscreenElementLike {
  requestFullscreen?: () => Promise<void> | void;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenDocumentLike {
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  documentElement?: FullscreenElementLike | null;
  exitFullscreen?: () => Promise<void> | void;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export interface FullscreenToggleResult {
  active: boolean;
  method: 'native' | 'fallback';
  errorMessage?: string;
}

export function getActiveFullscreenElement(doc: FullscreenDocumentLike | null | undefined): Element | null {
  if (!doc) return null;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function isNativeFullscreenSupported(doc: FullscreenDocumentLike | null | undefined): boolean {
  if (!doc) return false;
  const el = doc.documentElement;
  const hasRequester = Boolean(el && (el.requestFullscreen || el.webkitRequestFullscreen));
  if (!hasRequester) return false;
  if (typeof doc.fullscreenEnabled === 'boolean') return doc.fullscreenEnabled;
  if (typeof doc.webkitFullscreenEnabled === 'boolean') return doc.webkitFullscreenEnabled;
  return true;
}

export async function enterNativeFullscreen(
  doc: FullscreenDocumentLike | null | undefined
): Promise<FullscreenToggleResult> {
  const el = doc?.documentElement;
  if (!el) {
    return { active: true, method: 'fallback', errorMessage: 'Document introuvable' };
  }

  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen();
      return { active: true, method: 'native' };
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return { active: true, method: 'native' };
    }
    return { active: true, method: 'fallback', errorMessage: 'API plein écran indisponible' };
  } catch (err) {
    return {
      active: true,
      method: 'fallback',
      errorMessage: err instanceof Error ? err.message : 'Plein écran bloqué par le navigateur',
    };
  }
}

export async function exitNativeFullscreen(
  doc: FullscreenDocumentLike | null | undefined
): Promise<FullscreenToggleResult> {
  if (!doc || !getActiveFullscreenElement(doc)) {
    return { active: false, method: 'native' };
  }
  try {
    if (typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
      return { active: false, method: 'native' };
    }
    if (typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
      return { active: false, method: 'native' };
    }
  } catch {
    // ignore exit errors
  }
  return { active: false, method: 'fallback' };
}

export async function toggleNativeFullscreen(
  doc: FullscreenDocumentLike | null | undefined
): Promise<FullscreenToggleResult> {
  if (getActiveFullscreenElement(doc)) {
    return exitNativeFullscreen(doc);
  }
  return enterNativeFullscreen(doc);
}
