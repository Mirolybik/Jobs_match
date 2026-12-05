import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanSlots, scheduleError, scheduleLines } from '../src/utils.ts';
import { api, clearSession, getUser, query, setSession } from '../src/api.ts';

const store = new Map();
globalThis.sessionStorage = {
  getItem: (key) => store.get(key) || null,
  setItem: (key, value) => store.set(key, value),
  removeItem: (key) => store.delete(key),
};
const user = {
  id: 'candidate',
  email: 'test@example.com',
  role: 'CANDIDATE',
  status: 'ACTIVE',
  candidateProfile: null,
  company: null,
  createdAt: new Date().toISOString(),
};
test('availability payload removes response-only fields and keeps multiple intervals', () => {
  const slots = [
    { dayOfWeek: 2, start: '18:00', end: '20:00', day: 'Вторник', untrusted: 'field' },
    { dayOfWeek: 2, start: '21:00', end: '24:00' },
  ];
  assert.deepEqual(cleanSlots(slots), [
    { dayOfWeek: 2, start: '18:00', end: '20:00' },
    { dayOfWeek: 2, start: '21:00', end: '24:00' },
  ]);
  assert.equal(scheduleError(slots), '');
  assert.deepEqual(scheduleLines(slots), [{ days: 'Вт', times: '18:00–20:00, 21:00–24:00' }]);
});
test('schedule validates empty, overnight, malformed and required schedules', () => {
  assert.equal(scheduleError([]), '');
  assert.notEqual(scheduleError([], true), '');
  assert.notEqual(scheduleError([{ dayOfWeek: 2, start: '22:00', end: '06:00' }]), '');
  assert.notEqual(scheduleError([{ dayOfWeek: 2, start: '25:00', end: '26:00' }]), '');
});
test('queries use API page/limit and never send disabled matching or empty filters', () => {
  assert.equal(query({ page: 1, limit: 8, city: '', onlyMatching: false }), '?page=1&limit=8');
  assert.equal(
    new URLSearchParams(query({ onlyMatching: true }).slice(1)).get('onlyMatching'),
    'true',
  );
});
test('parallel catalog requests refresh expired access before optional-auth routes, once', async () => {
  clearSession();
  let refreshes = 0;
  const authorizations = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/auth/refresh')) {
      refreshes++;
      assert.equal(JSON.parse(options.body).refreshToken, 'old-refresh');
      await new Promise((r) => setTimeout(r, 10));
      return Response.json({
        user,
        tokens: {
          accessToken: 'new-access',
          refreshToken: 'new-refresh',
          tokenType: 'Bearer',
          expiresIn: 900,
        },
      });
    }
    authorizations.push(options.headers.Authorization);
    return Response.json({ items: [], meta: { page: 1, limit: 8, total: 0, pages: 0 } });
  };
  try {
    setSession({
      user,
      tokens: {
        accessToken: 'expired',
        refreshToken: 'old-refresh',
        expiresIn: 0,
        tokenType: 'Bearer',
      },
    });
    await Promise.all([api('/vacancies'), api('/vacancies?onlyMatching=true')]);
    assert.equal(refreshes, 1);
    assert.deepEqual(authorizations, ['Bearer new-access', 'Bearer new-access']);
    assert.equal(store.get('jobsmatch.refresh'), 'new-refresh');
  } finally {
    globalThis.fetch = original;
    clearSession();
  }
});
test('session revocation clears identity and refresh token after refresh refusal', async () => {
  clearSession();
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json({ message: 'Сессия недействительна', code: 'UNAUTHORIZED' }, { status: 401 });
  try {
    setSession({
      user,
      tokens: {
        accessToken: 'expired',
        refreshToken: 'revoked',
        expiresIn: 0,
        tokenType: 'Bearer',
      },
    });
    await assert.rejects(() => api('/vacancies'));
    assert.equal(getUser(), null);
    assert.equal(store.get('jobsmatch.refresh'), undefined);
  } finally {
    globalThis.fetch = original;
    clearSession();
  }
});
