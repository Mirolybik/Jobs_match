import test from 'node:test';
import assert from 'node:assert/strict';
import { api, setSession, clearSession, refreshSession, getUser, logout } from '../../frontend/src/api.ts';

// Use a disposable demo database. This creates uniquely named users and a vacancy.
// All requests go through Vite's actual /api proxy and the real frontend HTTP client.
test('frontend client → Vite proxy → API → PostgreSQL: full authentication and application flow', async () => {
  const nativeFetch = globalThis.fetch;
  const origin = process.env.INTEGRATION_WEB_URL || 'http://127.0.0.1:5173';
  const suffix = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  const candidateEmail = 'candidate-' + suffix + '@integration.example';
  const employerEmail = 'employer-' + suffix + '@integration.example';
  const publicPost = (path, body) => api(path, { method: 'POST', public: true, body: JSON.stringify(body) });
  const post = (path, body) => api(path, { method: 'POST', ...(body ? { body: JSON.stringify(body) } : {}) });
  globalThis.fetch = (url, options) => nativeFetch(new URL(url, origin), options);
  try {
    clearSession();
    const c = await publicPost('/auth/register/candidate', {
      email: candidateEmail, password: 'Candidate123', fullName: 'Проверка Соискателя', city: 'Москва',
    });
    assert.equal(c.user.role, 'CANDIDATE');
    assert.ok(c.tokens.accessToken && c.tokens.refreshToken);
    setSession(c);
    assert.equal((await api('/auth/me')).email, candidateEmail);
    await assert.rejects(() => publicPost('/auth/register/candidate', {
      email: candidateEmail, password: 'Candidate123', fullName: 'Повтор Регистрации', city: 'Москва',
    }), (e) => e.status === 409);
    const refreshed = await refreshSession();
    assert.notEqual(refreshed.tokens.refreshToken, c.tokens.refreshToken);
    const schedule = [{ dayOfWeek: 2, start: '18:00', end: '22:00' }];
    const profile = await api('/candidates/me/availability', { method: 'PUT', body: JSON.stringify({ intervals: schedule }) });
    assert.equal(profile.availability[0].start, '18:00');
    const e = await publicPost('/auth/register/employer', {
      email: employerEmail, password: 'Employer123', companyName: 'Проверка Компании', city: 'Москва', address: 'Тестовая улица, 1',
    });
    assert.equal(e.user.role, 'EMPLOYER');
    setSession(e);
    const vacancy = await post('/vacancies', {
      title: 'Проверка интеграции', description: 'Проверка подбора и отклика через клиент фронтенда',
      city: 'Москва', address: 'Тестовая улица, 1', hourlyRate: 450, schedule,
    });
    await post('/vacancies/' + vacancy.id + '/publish');
    setSession(refreshed);
    const match = await api('/vacancies/' + vacancy.id + '/match');
    assert.equal(match.status, 'MATCHED');
    const application = await post('/vacancies/' + vacancy.id + '/applications');
    assert.equal(application.snapshot.hourlyRate, 450);
    setSession(e);
    await post('/applications/' + application.id + '/invite');
    await api('/vacancies/' + vacancy.id, { method: 'PATCH', body: JSON.stringify({ hourlyRate: 600 }) });
    setSession(refreshed);
    const invited = await api('/applications/' + application.id);
    assert.equal(invited.status, 'INVITED');
    assert.equal(invited.snapshot.hourlyRate, 450);
    assert.equal(invited.vacancy.hourlyRate, 600);
    assert.equal(invited.history.length, 2);
    await logout();
    assert.equal(getUser(), null);
    await assert.rejects(() => publicPost('/auth/login', { email: candidateEmail, password: 'Wrong123' }), (e) => e.status === 401);
    const login = await publicPost('/auth/login', { email: candidateEmail, password: 'Candidate123' });
    assert.equal(login.user.id, c.user.id);
    for (const [email, password, role] of [
      ['anna@jobsmatch.ru', 'Candidate123', 'CANDIDATE'],
      ['hr@ritm.ru', 'Employer123', 'EMPLOYER'],
      ['admin@jobsmatch.ru', 'Admin12345', 'ADMIN'],
    ]) {
      const session = await publicPost('/auth/login', { email, password });
      assert.equal(session.user.role, role);
    }
  } finally { globalThis.fetch = nativeFetch; clearSession(); }
});
