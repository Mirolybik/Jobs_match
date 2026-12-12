import test from 'node:test';
import assert from 'node:assert/strict';
import { community, notificationTarget, mergeMessages, weekRange } from '../src/community-api.ts';
import { setSession, clearSession } from '../src/api.ts';
const user = { id: 'candidate', role: 'CANDIDATE' };
test('new mutation contracts send only writable DTO fields', async () => {
  const original = globalThis.fetch,
    requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push([url, options.method, options.body ? JSON.parse(options.body) : null]);
    return Response.json({});
  };
  setSession({
    user,
    tokens: { accessToken: 'test', refreshToken: 'test', expiresIn: 900 },
  });
  try {
    await community.favorite('vacancy', true);
    await community.favorite('vacancy', false);
    await community.review('application', 5, '  Всё хорошо  ');
    await community.review('application', 4, '');
    await community.disputeMessage(false, 'dispute', '  Сообщение  ', true);
    await community.disputeMessage(true, 'dispute', 'Заметка', true);
    await community.saveEarnings(
      {
        workDate: '2026-12-12',
        minutes: 240,
        amount: 1600,
        status: 'RECEIVED',
        note: '',
      },
      'manual',
    );
    assert.deepEqual(requests, [
      ['/api/v1/vacancies/vacancy/favorite', 'POST', null],
      ['/api/v1/vacancies/vacancy/favorite', 'DELETE', null],
      ['/api/v1/applications/application/reviews', 'POST', { rating: 5, comment: 'Всё хорошо' }],
      ['/api/v1/applications/application/reviews', 'POST', { rating: 4 }],
      ['/api/v1/disputes/dispute/messages', 'POST', { body: 'Сообщение' }],
      ['/api/v1/admin/disputes/dispute/messages', 'POST', { body: 'Заметка', isInternal: true }],
      [
        '/api/v1/candidates/me/earnings/manual',
        'PATCH',
        {
          workDate: '2026-12-12',
          minutes: 240,
          amount: 1600,
          status: 'RECEIVED',
          note: '',
        },
      ],
    ]);
  } finally {
    globalThis.fetch = original;
    clearSession();
  }
});
test('notification destinations use typed data and role, never arbitrary URLs', () => {
  assert.equal(
    notificationTarget({ type: 'MESSAGE', data: { conversationId: 'abc' } }, 'CANDIDATE'),
    '/messages/abc',
  );
  assert.equal(
    notificationTarget({ type: 'DISPUTE', data: { disputeId: 'abc' } }, 'ADMIN'),
    '/admin/disputes/abc',
  );
  assert.equal(notificationTarget({ type: 'VERIFICATION', data: {} }, 'EMPLOYER'), '/verification');
  assert.equal(
    notificationTarget({ type: 'APPLICATION_STATUS', data: { applicationId: 'abc' } }, 'EMPLOYER'),
    '/activity/applications/abc',
  );
  assert.equal(
    notificationTarget({ type: 'SYSTEM', data: { url: 'https://example.com' } }, 'ADMIN'),
    null,
  );
  assert.equal(
    notificationTarget({ type: 'MESSAGE', data: { conversationId: { id: 'abc' } } }, 'CANDIDATE'),
    null,
  );
});
test('chat merges reverse-page history, removes duplicates and refreshes read receipts', () => {
  const first = { id: '1', createdAt: '2026-12-12T10:00:00Z', read: false };
  const newer = { id: '2', createdAt: '2026-12-12T10:00:01Z' };
  const merged = mergeMessages([newer, first], [{ ...first, read: true }]);
  assert.deepEqual(
    merged.map((m) => m.id),
    ['1', '2'],
  );
  assert.equal(merged[0].read, true);
});
test('week periods work on Sunday and across a year boundary', () => {
  assert.deepEqual(weekRange(new Date(2027, 0, 3, 23)), {
    from: '2026-12-28',
    to: '2027-01-03',
  });
  assert.deepEqual(weekRange(new Date(2026, 11, 7, 0)), {
    from: '2026-12-07',
    to: '2026-12-13',
  });
});

test('demo login shortcuts match the API verification accounts', async () => {
  const { DEMO_ACCOUNTS: frontend } = await import('../src/demo-accounts.ts');
  const { DEMO_ACCOUNTS: backend } = await import('../../backend/prisma/demo-accounts.mjs');
  assert.deepEqual(frontend, backend);
  assert.equal(new Set(frontend.map((a) => a.role)).size, 3);
});
