import type { BookDocument } from '../model/types';

export interface ActiveSessionMeta {
  projectId: string;
  title: string;
  pageIndex: number;
  screen: 'dashboard' | 'editor';
  dirty: boolean;
  lastModifiedAt: string;
  lastSavedAt: string | null;
  wordCount: number;
  pageCount: number;
  dismissedAt?: string | null;
}

export interface DraftBackupPayload {
  doc: BookDocument;
  pageIndex: number;
  dirty: boolean;
  capturedAt: string;
  wordCount: number;
  pageCount: number;
}

export interface RecoveryDecision {
  doc: BookDocument;
  wasRecoveredFromUnsavedDraft: boolean;
  pageIndex: number;
}

export interface ResumeCandidate {
  project: BookDocument;
  pageIndex: number;
  isRecoveredUnsaved: boolean;
  isInProgress: boolean;
  lastSavedAt: string | null;
}

function toTimestampMs(iso: string | undefined | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function clampPageIndex(pageIndex: number, pageCount?: number): number {
  const safe = Number.isFinite(pageIndex) ? Math.max(0, Math.floor(pageIndex)) : 0;
  if (typeof pageCount === 'number' && Number.isFinite(pageCount) && pageCount > 0) {
    return Math.min(safe, Math.max(0, Math.floor(pageCount) - 1));
  }
  return safe;
}

export function pickNewerDocument(
  storedDoc: BookDocument | undefined,
  draft: DraftBackupPayload | null
): RecoveryDecision | null {
  if (!draft || !draft.doc || !draft.doc.id) {
    return null;
  }

  if (!storedDoc) {
    return {
      doc: draft.doc,
      wasRecoveredFromUnsavedDraft: true,
      pageIndex: clampPageIndex(draft.pageIndex),
    };
  }

  if (storedDoc.id !== draft.doc.id) {
    return null;
  }

  const draftMs = Math.max(toTimestampMs(draft.doc.updatedAt), toTimestampMs(draft.capturedAt));
  const storedMs = toTimestampMs(storedDoc.updatedAt);

  if (draft.dirty && draftMs >= storedMs) {
    return {
      doc: draft.doc,
      wasRecoveredFromUnsavedDraft: true,
      pageIndex: clampPageIndex(draft.pageIndex),
    };
  }

  if (draftMs > storedMs + 50) {
    return {
      doc: draft.doc,
      wasRecoveredFromUnsavedDraft: true,
      pageIndex: clampPageIndex(draft.pageIndex),
    };
  }

  return {
    doc: storedDoc,
    wasRecoveredFromUnsavedDraft: false,
    pageIndex: clampPageIndex(draft.pageIndex),
  };
}

export function getUnfinishedProjects(projects: BookDocument[]): BookDocument[] {
  return projects
    .filter((p) => p.status === 'draft' || p.status === 'review')
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function selectResumeCandidate(
  projects: BookDocument[],
  sessionMeta: ActiveSessionMeta | null,
  recoveredProjectId?: string | null
): ResumeCandidate | null {
  const nonArchived = projects
    .filter((p) => p.status !== 'archived')
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  if (nonArchived.length === 0) {
    return null;
  }

  if (
    sessionMeta?.dismissedAt &&
    toTimestampMs(sessionMeta.dismissedAt) >= toTimestampMs(sessionMeta.lastModifiedAt) &&
    !recoveredProjectId
  ) {
    return null;
  }

  if (recoveredProjectId) {
    const recoveredProj = nonArchived.find((p) => p.id === recoveredProjectId);
    if (recoveredProj) {
      return {
        project: recoveredProj,
        pageIndex: clampPageIndex(sessionMeta?.projectId === recoveredProj.id ? sessionMeta.pageIndex : 0),
        isRecoveredUnsaved: true,
        isInProgress: recoveredProj.status === 'draft' || recoveredProj.status === 'review',
        lastSavedAt: sessionMeta?.lastSavedAt ?? recoveredProj.updatedAt,
      };
    }
  }

  if (sessionMeta?.projectId) {
    const sessionProj = nonArchived.find((p) => p.id === sessionMeta.projectId);
    if (sessionProj) {
      const isInProgress =
        sessionProj.status === 'draft' ||
        sessionProj.status === 'review' ||
        sessionMeta.screen === 'editor' ||
        sessionMeta.dirty;
      if (isInProgress) {
        return {
          project: sessionProj,
          pageIndex: clampPageIndex(sessionMeta.pageIndex),
          isRecoveredUnsaved: sessionMeta.dirty,
          isInProgress: true,
          lastSavedAt: sessionMeta.lastSavedAt ?? sessionProj.updatedAt,
        };
      }
    }
  }

  const latestUnfinished = getUnfinishedProjects(nonArchived)[0];
  if (!latestUnfinished) {
    return null;
  }

  return {
    project: latestUnfinished,
    pageIndex: sessionMeta?.projectId === latestUnfinished.id ? clampPageIndex(sessionMeta.pageIndex) : 0,
    isRecoveredUnsaved: false,
    isInProgress: true,
    lastSavedAt: latestUnfinished.updatedAt,
  };
}

export function formatRelativeSaveTime(isoDate: string | null | undefined, nowMs = Date.now()): string {
  const ts = toTimestampMs(isoDate);
  if (!ts) return 'jamais';
  const diffSec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (diffSec < 45) return 'à l’instant';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `il y a ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `il y a ${diffHours} h`;
  const d = new Date(ts);
  return `le ${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}
