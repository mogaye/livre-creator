import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getActiveFullscreenElement,
  isNativeFullscreenSupported,
  toggleNativeFullscreen,
  type FullscreenDocumentLike,
} from '../src/core/editorial/fullscreen';

test('toggleNativeFullscreen enters and exits native fullscreen when allowed', async () => {
  const fakeEl = {} as Element;
  const doc: FullscreenDocumentLike = {
    fullscreenElement: null,
    fullscreenEnabled: true,
    documentElement: {
      requestFullscreen: async () => {
        doc.fullscreenElement = fakeEl;
      },
    },
    exitFullscreen: async () => {
      doc.fullscreenElement = null;
    },
  };

  assert.equal(isNativeFullscreenSupported(doc), true);
  const enterRes = await toggleNativeFullscreen(doc);
  assert.equal(enterRes.active, true);
  assert.equal(enterRes.method, 'native');
  assert.equal(getActiveFullscreenElement(doc), fakeEl);

  const exitRes = await toggleNativeFullscreen(doc);
  assert.equal(exitRes.active, false);
  assert.equal(exitRes.method, 'native');
  assert.equal(getActiveFullscreenElement(doc), null);
});

test('toggleNativeFullscreen falls back cleanly when iframe blocks requestFullscreen', async () => {
  const doc: FullscreenDocumentLike = {
    fullscreenElement: null,
    fullscreenEnabled: false,
    documentElement: {
      requestFullscreen: async () => {
        throw new Error('Permissions policy disallow fullscreen');
      },
    },
  };

  assert.equal(isNativeFullscreenSupported(doc), false);
  const res = await toggleNativeFullscreen(doc);
  assert.equal(res.active, true);
  assert.equal(res.method, 'fallback');
  assert.ok(res.errorMessage?.includes('Permissions policy'));
});
