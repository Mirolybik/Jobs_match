/** Verifies the three seeded teaching accounts through the actual login form and API. */
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DEMO_ACCOUNTS } from '../../backend/prisma/demo-accounts.mjs';
const origin = process.env.INTEGRATION_WEB_URL || 'http://127.0.0.1:5173';
const output = resolve(process.env.DEMO_TEST_OUTPUT || 'test-results/demo');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
  args: process.env.PLAYWRIGHT_CHROMIUM_ARGS
    ? JSON.parse(process.env.PLAYWRIGHT_CHROMIUM_ARGS)
    : ['--no-sandbox', '--disable-dev-shm-usage'],
});
const errors = [],
  checks = [];
async function get(path, session) {
  const r = await fetch(origin + '/api/v1' + path, {
    headers: { Authorization: 'Bearer ' + session.tokens.accessToken },
  });
  assert.ok(r.ok, `${path}: ${r.status}`);
  return r.json();
}
try {
  for (const account of DEMO_ACCOUNTS) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(origin);
    await page.locator('.site-header').getByRole('button', { name: 'Войти', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Электронная почта').fill(account.email);
    await dialog.getByLabel('Пароль', { exact: true }).fill(account.password);
    const login = page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/auth/login') && r.request().method() === 'POST',
    );
    await dialog.getByRole('button', { name: 'Войти в аккаунт' }).click();
    const response = await login;
    assert.equal(response.status(), 200);
    const session = await response.json();
    assert.equal(session.user.role, account.role);
    await expect(page).toHaveURL(origin + '/overview');
    await expect(page.locator('.overview-card')).toHaveCount(8);
    if (account.role === 'CANDIDATE') {
      const [favorites, earnings, apps, chats, reviews, disputes, notifications] =
        await Promise.all([
          get('/favorites', session),
          get('/candidates/me/earnings', session),
          get('/applications/me', session),
          get('/conversations', session),
          get('/candidates/me/reviews', session),
          get('/disputes/me', session),
          get('/notifications', session),
        ]);
      assert.ok(favorites.meta.total >= 4);
      assert.ok(earnings.summary.plannedAmount > 0 && earnings.summary.receivedAmount > 0);
      assert.ok(
        earnings.items.some((v) => v.source === 'APPLICATION') &&
          earnings.items.filter((v) => v.source === 'MANUAL').length >= 2,
      );
      const statuses = new Set(apps.items.map((a) => a.status));
      for (const s of ['PENDING', 'INVITED', 'COMPLETED']) assert.ok(statuses.has(s));
      assert.ok(
        chats.meta.total > 0 &&
          reviews.summary.count > 0 &&
          disputes.meta.total > 0 &&
          notifications.meta.total > 0,
      );
      const completed = apps.items.find((a) => a.vacancy.title === 'Упаковщик заказов');
      assert.ok(completed);
      assert.equal((await get(`/applications/${completed.id}/reviews`, session)).items.length, 0);
      checks.push(
        'Anna: favorites, forecast and manual earnings, three application states, chat, reviews and dispute',
      );
    } else if (account.role === 'EMPLOYER') {
      const [apps, chats, reviews, verification, disputes, notifications] = await Promise.all([
        get('/applications/inbox', session),
        get('/conversations', session),
        get('/companies/me/reviews', session),
        get('/companies/me/verification', session),
        get('/disputes/me', session),
        get('/notifications', session),
      ]);
      const anna = apps.items.filter((a) => a.candidate.fullName === 'Анна Смирнова');
      for (const s of ['PENDING', 'INVITED', 'COMPLETED'])
        assert.ok(anna.some((a) => a.status === s));
      assert.ok(chats.items.some((c) => c.counterpart.name === 'Анна Смирнова'));
      assert.ok(reviews.summary.count > 0);
      assert.equal(verification.status, 'PENDING');
      assert.ok(verification.lastRequest);
      assert.ok(disputes.items.some((d) => d.application.candidate.fullName === 'Анна Смирнова'));
      assert.ok(notifications.meta.total > 0);
      checks.push(
        'Ritm: inbox for Anna, same chat and dispute, reviews, verification and notifications',
      );
    } else {
      const [verifications, disputes, notifications] = await Promise.all([
        get('/admin/verifications?status=PENDING', session),
        get('/admin/disputes?status=OPEN', session),
        get('/notifications', session),
      ]);
      assert.ok(verifications.items.some((v) => v.company.name === 'Кофейня «Ритм»'));
      assert.ok(disputes.items.some((d) => d.application.candidate.fullName === 'Анна Смирнова'));
      assert.ok(notifications.meta.total > 0);
      checks.push('Admin: Ritm verification, Anna dispute and matching notifications');
    }
    await page.screenshot({
      path: resolve(output, account.role.toLowerCase() + '-desktop.png'),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.reload();
    await expect(page.locator('.overview-card')).toHaveCount(8);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    await page.screenshot({
      path: resolve(output, account.role.toLowerCase() + '-mobile.png'),
      fullPage: true,
    });
    await context.close();
    console.log('PASS seeded login and complete role overview: ' + account.role);
  }
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(origin);
  await page.locator('.site-header').getByRole('button', { name: 'Войти', exact: true }).click();
  await page.getByText('Тестовые аккаунты для демонстрации', { exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Соискатель', exact: true }).click();
  await expect(page).toHaveURL(origin + '/overview');
  await context.close();
  assert.deepEqual(errors, []);
  checks.push('Manual logins, session reload and opt-in candidate shortcut all succeed');
  await writeFile(
    resolve(output, 'result.json'),
    JSON.stringify(
      { checks, uncaughtErrors: errors, timestamp: new Date().toISOString() },
      null,
      2,
    ),
  );
  console.log(
    'PASS all three seeded manual logins, filled dashboards, mobile reload and demo shortcut',
  );
} finally {
  await browser.close();
}
