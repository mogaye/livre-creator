import test from 'node:test';
import assert from 'node:assert/strict';
import { createPureBlankDocument } from '../src/core/model/defaults';
import {
  formatRelativeSaveTime,
  getUnfinishedProjects,
  pickNewerDocument,
  selectResumeCandidate,
  type ActiveSessionMeta,
  type DraftBackupPayload,
} from '../src/core/storage/draftRecovery';

test('pickNewerDocument recovers dirty draft newer than stored project', () => {
  const stored = createPureBlankDocument('Mon roman');
  stored.updatedAt = '2026-12-01T10:00:00.000Z';

  const draftDoc = structuredClone(stored);
  draftDoc.title = 'Mon roman (modifié)';
  draftDoc.updatedAt = '2026-12-01T10:00:05.000Z';

  const draft: DraftBackupPayload = {
    doc: draftDoc,
    pageIndex: 2,
    dirty: true,
    capturedAt: '2026-12-01T10:00:05.000Z',
    wordCount: 42,
    pageCount: 3,
  };

  const decision = pickNewerDocument(stored, draft);
  assert.ok(decision);
  assert.equal(decision.wasRecoveredFromUnsavedDraft, true);
  assert.equal(decision.doc.title, 'Mon roman (modifié)');
  assert.equal(decision.pageIndex, 2);
});

test('pickNewerDocument recovers orphan draft when IndexedDB record is missing', () => {
  const draftDoc = createPureBlankDocument('Brouillon orphelin');
  const draft: DraftBackupPayload = {
    doc: draftDoc,
    pageIndex: 1,
    dirty: false,
    capturedAt: draftDoc.updatedAt,
    wordCount: 10,
    pageCount: 1,
  };

  const decision = pickNewerDocument(undefined, draft);
  assert.ok(decision);
  assert.equal(decision.wasRecoveredFromUnsavedDraft, true);
  assert.equal(decision.doc.id, draftDoc.id);
  assert.equal(decision.pageIndex, 1);
});

test('pickNewerDocument prefers newer stored project over clean older draft', () => {
  const stored = createPureBlankDocument('Version récente');
  stored.updatedAt = '2026-12-01T10:05:00.000Z';

  const oldDraftDoc = structuredClone(stored);
  oldDraftDoc.title = 'Ancienne version';
  oldDraftDoc.updatedAt = '2026-12-01T10:00:00.000Z';

  const draft: DraftBackupPayload = {
    doc: oldDraftDoc,
    pageIndex: 0,
    dirty: false,
    capturedAt: '2026-12-01T10:00:00.000Z',
    wordCount: 5,
    pageCount: 1,
  };

  const decision = pickNewerDocument(stored, draft);
  assert.ok(decision);
  assert.equal(decision.wasRecoveredFromUnsavedDraft, false);
  assert.equal(decision.doc.title, 'Version récente');
});

test('selectResumeCandidate prioritizes session project & pageIndex, respects dismissal and archived status', () => {
  const p1 = createPureBlankDocument('Projet 1');
  p1.updatedAt = '2026-12-01T09:00:00.000Z';
  p1.status = 'ready';

  const p2 = createPureBlankDocument('Projet 2 en cours');
  p2.updatedAt = '2026-12-01T10:00:00.000Z';
  p2.status = 'draft';

  const p3Archived = createPureBlankDocument('Projet archivé');
  p3Archived.updatedAt = '2026-12-01T11:00:00.000Z';
  p3Archived.status = 'archived';

  const session: ActiveSessionMeta = {
    projectId: p2.id,
    title: p2.title,
    pageIndex: 3,
    screen: 'editor',
    dirty: false,
    lastModifiedAt: '2026-12-01T10:00:00.000Z',
    lastSavedAt: '2026-12-01T10:00:00.000Z',
    wordCount: 120,
    pageCount: 5,
  };

  const candidate = selectResumeCandidate([p1, p2, p3Archived], session, null);
  assert.ok(candidate);
  assert.equal(candidate.project.id, p2.id);
  assert.equal(candidate.pageIndex, 3);
  assert.equal(candidate.isRecoveredUnsaved, false);

  const dismissedSession: ActiveSessionMeta = {
    ...session,
    dismissedAt: '2026-12-01T10:01:00.000Z',
  };
  const dismissedCandidate = selectResumeCandidate([p1, p2, p3Archived], dismissedSession, null);
  assert.equal(dismissedCandidate, null);

  // Recovered crash draft overrides dismissal
  const crashCandidate = selectResumeCandidate([p1, p2, p3Archived], dismissedSession, p2.id);
  assert.ok(crashCandidate);
  assert.equal(crashCandidate.isRecoveredUnsaved, true);
});

test('getUnfinishedProjects returns only draft and review projects sorted newest first', () => {
  const d1 = createPureBlankDocument('Draft vieux');
  d1.status = 'draft';
  d1.updatedAt = '2026-12-01T08:00:00.000Z';

  const r1 = createPureBlankDocument('En révision récent');
  r1.status = 'review';
  r1.updatedAt = '2026-12-01T12:00:00.000Z';

  const ready = createPureBlankDocument('Prêt');
  ready.status = 'ready';
  ready.updatedAt = '2026-12-01T13:00:00.000Z';

  const res = getUnfinishedProjects([d1, ready, r1]);
  assert.deepEqual(
    res.map((p) => p.id),
    [r1.id, d1.id]
  );
});

test('formatRelativeSaveTime formats French relative save times cleanly', () => {
  const now = Date.parse('2026-12-01T12:00:00.000Z');
  assert.equal(formatRelativeSaveTime('2026-12-01T11:59:45.000Z', now), 'à l’instant');
  assert.equal(formatRelativeSaveTime('2026-12-01T11:55:00.000Z', now), 'il y a 5 min');
  assert.equal(formatRelativeSaveTime('2026-12-01T09:00:00.000Z', now), 'il y a 3 h');
  assert.equal(formatRelativeSaveTime(null, now), 'jamais');
});
