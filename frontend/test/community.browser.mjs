/** Real-browser integration. Start API + frontend against a disposable test DB first. */
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const origin = process.env.INTEGRATION_WEB_URL || 'http://127.0.0.1:5173';
const output = resolve(process.env.COMMUNITY_TEST_OUTPUT || 'test-results/community');
await mkdir(output, { recursive: true });
const tag = Date.now().toString(36),
  password = 'CommunityTest123';
const checks = [];
const ok = (name) => {
  checks.push(name);
  console.log('PASS ' + name);
};
async function request(path, session, method = 'GET', body, status) {
  const r = await fetch(origin + '/api/v1' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: 'Bearer ' + session.tokens.accessToken } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const d = await r.json().catch(() => null);
  if (status) assert.equal(r.status, status, `${method} ${path}: ${JSON.stringify(d)}`);
  else assert.ok(r.ok, `${method} ${path}: ${r.status} ${JSON.stringify(d)}`);
  return d;
}
const candidate = await request('/auth/register/candidate', null, 'POST', {
  email: `candidate-${tag}@example.com`,
  password,
  fullName: 'Тестовый Соискатель',
  city: 'Москва',
});
const employer = await request('/auth/register/employer', null, 'POST', {
  email: `employer-${tag}@example.com`,
  password,
  companyName: 'Кофейня тест ' + tag,
  city: 'Москва',
  address: 'ул. Тестовая, 12',
});
const admin = await request('/auth/login', null, 'POST', {
  email: process.env.TEST_ADMIN_EMAIL || 'admin@jobsmatch.ru',
  password: process.env.TEST_ADMIN_PASSWORD || 'Admin12345',
});
await request('/candidates/me/availability', candidate, 'PUT', {
  intervals: [
    { dayOfWeek: 2, start: '18:00', end: '22:00' },
    { dayOfWeek: 4, start: '18:00', end: '22:00' },
  ],
});
const vacancy = await request('/vacancies', employer, 'POST', {
  title: 'Бариста ' + tag,
  description: 'Приготовление напитков и обслуживание гостей по вечерам.',
  city: 'Москва',
  address: 'ул. Тестовая, 12',
  hourlyRate: 400,
  responseDeadlineHours: 48,
  schedule: [
    { dayOfWeek: 2, start: '18:00', end: '22:00' },
    { dayOfWeek: 4, start: '18:00', end: '22:00' },
  ],
});
await request(`/vacancies/${vacancy.id}/publish`, employer, 'POST');
ok('registration, weekly availability and published matching vacancy');
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
  args: process.env.PLAYWRIGHT_CHROMIUM_ARGS
    ? JSON.parse(process.env.PLAYWRIGHT_CHROMIUM_ARGS)
    : ['--no-sandbox', '--disable-dev-shm-usage'],
});
const contexts = [];
const errors = [];
async function open(session, viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({
    viewport,
    reducedMotion: 'reduce',
  });
  contexts.push(context);
  await context.addInitScript((token) => {
    if (!sessionStorage.getItem('jobsmatch.refresh'))
      sessionStorage.setItem('jobsmatch.refresh', token);
  }, session.tokens.refreshToken);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}
async function goto(page, path) {
  await page.goto(origin + path);
  await page.locator('.workspace-shell').waitFor();
  await page
    .locator('.skeletons')
    .waitFor({ state: 'hidden', timeout: 15000 })
    .catch(() => {});
}
async function shot(page, name) {
  await page.screenshot({
    path: resolve(output, name + '.png'),
    fullPage: true,
  });
}
try {
  const c = await open(candidate),
    e = await open(employer),
    a = await open(admin);
  await goto(c, '/vacancies');
  const card = c.locator('.vacancy-card').filter({ hasText: vacancy.title });
  await expect(card).toBeVisible();
  await c.route(
    '**/api/v1/vacancies/*/favorite',
    async (route) => {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Тестовый сбой соединения' }),
      });
    },
    { times: 1 },
  );
  await card.getByRole('button', { name: 'Сохранить вакансию' }).click();
  await expect(card.getByRole('button', { name: 'Сохранить вакансию' })).toBeEnabled();
  await expect(c.getByText('Тестовый сбой соединения')).toBeVisible();
  assert.equal((await request('/favorites/ids', candidate)).vacancyIds.includes(vacancy.id), false);
  ok('failed favorite mutation rolls back its optimistic state');
  await card.getByRole('button', { name: 'Сохранить вакансию' }).click();
  await expect(card.getByRole('button', { name: 'Убрать из избранного' })).toBeEnabled();
  await goto(c, '/favorites');
  await expect(c.locator('.vacancy-card').filter({ hasText: vacancy.title })).toBeVisible();
  assert.ok((await request('/favorites/ids', candidate)).vacancyIds.includes(vacancy.id));
  await shot(c, '01-favorites');
  ok('favorite is persisted and displayed after page reload');
  await goto(c, '/earnings');
  await c.getByRole('button', { name: 'Добавить подработку' }).click();
  await c.getByLabel('Заметка').fill('Смена тест ' + tag);
  await c.getByRole('button', { name: 'Сохранить запись', exact: true }).click();
  await expect(c.getByRole('dialog')).toHaveCount(0);
  await expect(c.locator('.earning-row').filter({ hasText: 'Смена тест ' + tag })).toContainText(
    '1 600',
  );
  await shot(c, '02-earnings');
  const manual = (await request('/candidates/me/earnings', candidate)).items.find(
    (v) => v.note === 'Смена тест ' + tag,
  );
  assert.ok(manual);
  await c
    .locator('.earning-row')
    .filter({ hasText: 'Смена тест ' + tag })
    .getByRole('button', { name: 'Изменить' })
    .click();
  await c.getByLabel('Ставка, ₽ / ч').fill('500');
  await c.getByLabel('Заметка').fill('');
  await c.getByRole('button', { name: 'Сохранить запись', exact: true }).click();
  await expect(c.getByRole('dialog')).toHaveCount(0);
  const updated = (await request('/candidates/me/earnings', candidate)).items.find(
    (v) => v.id === manual.id,
  );
  assert.equal(updated.amount, 2000);
  assert.equal(updated.note, null);
  await c
    .locator('.earning-row')
    .first()
    .getByRole('button', { name: 'Удалить', exact: true })
    .click();
  await c.getByRole('button', { name: 'Подтвердить', exact: true }).click();
  await expect(c.getByRole('dialog')).toHaveCount(0);
  assert.equal(
    (await request('/candidates/me/earnings', candidate)).items.some((v) => v.id === manual.id),
    false,
  );
  ok('manual earnings create, edit, clear note, delete through browser and DB');
  await goto(c, '/vacancies');
  await c
    .locator('.vacancy-card')
    .filter({ hasText: vacancy.title })
    .getByRole('button', { name: 'Подробнее' })
    .click();
  await c.getByRole('button', { name: 'Откликнуться', exact: true }).click();
  await c.getByRole('button', { name: 'Подтвердить и отправить' }).click();
  await expect(c.getByText('Вы уже откликнулись на эту вакансию.', { exact: false })).toBeVisible();
  const app = (await request('/applications/me', candidate)).items.find(
    (v) => v.vacancy.id === vacancy.id,
  );
  assert.ok(app);
  assert.equal(app.status, 'PENDING');
  await goto(c, `/activity/applications/${app.id}`);
  await c.getByRole('button', { name: 'Написать', exact: true }).click();
  await expect(c).toHaveURL(/\/messages\//);
  await c.getByLabel('Сообщение', { exact: true }).fill('Здравствуйте! Уточню место встречи.');
  await c.getByRole('button', { name: 'Отправить', exact: false }).click();
  await expect(c.locator('.message.mine')).toContainText('Уточню место встречи');
  const conv = (await request('/conversations', candidate)).items.find(
    (v) => v.applicationId === app.id,
  );
  assert.ok(conv);
  await goto(e, `/messages/${conv.id}`);
  await expect(e.locator('.message')).toContainText('Уточню место встречи');
  await e.getByLabel('Сообщение', { exact: true }).fill('Ждём вас у входа в кофейню.');
  await e.getByRole('button', { name: 'Отправить', exact: false }).click();
  await expect(c.locator('.message').filter({ hasText: 'Ждём вас у входа' })).toBeVisible({
    timeout: 10000,
  });
  await shot(c, '03-chat');
  await c.getByLabel('Сообщение', { exact: true }).fill('Черновик не должен пропадать');
  await c.waitForTimeout(5500);
  await expect(c.getByLabel('Сообщение', { exact: true })).toHaveValue(
    'Черновик не должен пропадать',
  );
  // The hook responds to the same visibility event as a real background tab.
  let polls = 0;
  const listener = (req) => {
    if (req.url().includes(`/conversations/${conv.id}/messages`) && req.method() === 'GET') polls++;
  };
  c.on('request', listener);
  await c.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hiddenPolls = polls;
  await c.waitForTimeout(5700);
  assert.equal(polls, hiddenPolls);
  await c.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => polls).toBeGreaterThan(hiddenPolls);
  c.off('request', listener);
  ok('two-sided chat, live reply, draft preservation and visibility-paused polling');
  await goto(e, `/activity/applications/${app.id}`);
  await expect(e.getByRole('button', { name: 'Пригласить', exact: true })).toBeVisible();
  await e.getByRole('button', { name: 'Пригласить', exact: true }).click();
  await expect(e.getByRole('button', { name: 'Работа выполнена', exact: true })).toBeVisible();
  await e.getByRole('button', { name: 'Работа выполнена', exact: true }).click();
  await e.getByRole('button', { name: 'Подтвердить', exact: true }).click();
  await expect(e.getByRole('button', { name: 'Работа выполнена', exact: true })).toHaveCount(0);
  assert.equal((await request(`/applications/${app.id}`, candidate)).status, 'COMPLETED');
  await e.getByLabel('Ваш опыт (необязательно)').fill('Всё выполнено в срок, спасибо за работу.');
  await e.getByRole('button', { name: 'Опубликовать отзыв' }).click();
  await expect(e.getByText('Ваш отзыв опубликован')).toBeVisible();
  await goto(c, `/activity/applications/${app.id}`);
  await c
    .getByLabel('Ваш опыт (необязательно)')
    .fill('Оплата и график соответствовали договорённости.');
  await c.getByRole('button', { name: 'Опубликовать отзыв' }).click();
  await expect(c.getByText('Ваш отзыв опубликован')).toBeVisible();
  await shot(c, '04-application-reviews');
  assert.equal((await request(`/applications/${app.id}/reviews`, candidate)).items.length, 2);
  await request(`/applications/${app.id}/reviews`, candidate, 'POST', { rating: 5 }, 409);
  ok('invitation, completion and two reviews; duplicate review rejected');
  await c.getByRole('button', { name: 'Открыть спор', exact: true }).click();
  await c.getByLabel('Причина спора').fill('Уточнение условий тест ' + tag);
  await c
    .getByLabel('Подробности')
    .fill('Нужно проверить условия расчёта оплаты после завершения смены.');
  await c.getByRole('button', { name: 'Отправить на рассмотрение' }).click();
  await expect(c).toHaveURL(/\/disputes\//);
  const dispute = (await request('/disputes/me', candidate)).items.find(
    (v) => v.applicationId === app.id,
  );
  assert.ok(dispute);
  await goto(a, `/admin/disputes/${dispute.id}`);
  await a.getByRole('button', { name: 'Взять в работу' }).click();
  await expect(a.getByRole('button', { name: 'Взять в работу' })).toHaveCount(0);
  await a.getByLabel('Внутренняя заметка — участники её не увидят').check();
  await a
    .getByLabel('Внутренняя заметка (только администраторам)', { exact: true })
    .fill('Внутренний разбор тест ' + tag);
  await a.getByRole('button', { name: 'Отправить', exact: true }).click();
  await expect(a.locator('.dispute-message.internal')).toContainText('Внутренний разбор');
  const candidateMessages = await request(`/disputes/${dispute.id}/messages`, candidate);
  assert.ok(candidateMessages.items.every((m) => !m.isInternal));
  await a.getByLabel('Внутренняя заметка — участники её не увидят').uncheck();
  await a
    .getByLabel('Сообщение участникам', { exact: true })
    .fill('Условия проверены, обе стороны могут уточнить расчёт.');
  await a.getByRole('button', { name: 'Отправить', exact: true }).click();
  await expect(
    a.locator('.dispute-message').filter({ hasText: 'Условия проверены' }),
  ).toBeVisible();
  await shot(a, '05-admin-dispute');
  await a.getByLabel('В чью пользу').selectOption('CANDIDATE');
  await a
    .getByLabel('Объяснение решения')
    .fill('Стороны согласовали расчёт. Спор решён в пользу соискателя.');
  await a.getByRole('button', { name: 'Закрыть спор с решением' }).click();
  await expect(a.getByText('Спор закрыт. Новые сообщения', { exact: false })).toBeVisible();
  const resolved = await request(`/disputes/${dispute.id}`, candidate);
  assert.equal(resolved.status, 'RESOLVED');
  assert.equal(resolved.resolvedInFavorOf, 'CANDIDATE');
  await request(
    `/disputes/${dispute.id}/messages`,
    candidate,
    'POST',
    { body: 'Позднее сообщение' },
    409,
  );
  ok('dispute create, internal-note privacy, public message, resolution and closed-state guard');
  await goto(e, '/verification');
  await e.getByLabel('Контактное лицо').fill('Пётр Иванов');
  await e.getByLabel('Контактный телефон').fill('+7 999 123-45-67');
  await e.getByLabel('ИНН (необязательно)').fill('7701234567');
  await e.getByRole('button', { name: 'Отправить на проверку' }).click();
  await expect(e.getByText('Проверка уже идёт.', { exact: false })).toBeVisible();
  const verification = (await request('/companies/me/verification', employer)).lastRequest;
  assert.ok(verification);
  await goto(a, `/admin/verifications/${verification.id}`);
  await a.getByLabel('Комментарий работодателю').fill('Реквизиты и контактное лицо проверены.');
  await shot(a, '06-admin-verification');
  await a.getByRole('button', { name: 'Сохранить решение' }).click();
  await expect(a.getByRole('button', { name: 'Сохранить решение' })).toHaveCount(0);
  assert.equal((await request('/companies/me/verification', employer)).status, 'VERIFIED');
  await goto(c, '/favorites');
  await expect(
    c
      .locator('.vacancy-card')
      .filter({ hasText: vacancy.title })
      .getByText('Проверена', { exact: true }),
  ).toBeVisible();
  ok('verification submitted, approved, and verified company badge rendered');
  await goto(c, '/notifications');
  await expect(c.locator('.notification-card')).not.toHaveCount(0);
  await shot(c, '07-notifications');
  await c.getByRole('button', { name: 'Прочитать все' }).click();
  await expect
    .poll(async () => (await request('/notifications/unread-count', candidate)).unreadCount)
    .toBe(0);
  ok('notifications fetched and read-all persists');
  // Server enforces role and ownership independently of navigation.
  await request('/admin/disputes', candidate, 'GET', undefined, 403);
  await request('/favorites', employer, 'GET', undefined, 403);
  const outsider = await request('/auth/register/candidate', null, 'POST', {
    email: `outsider-${tag}@example.com`,
    password,
    fullName: 'Другой Соискатель',
    city: 'Москва',
  });
  await request(`/conversations/${conv.id}`, outsider, 'GET', undefined, 403);
  await request(`/disputes/${dispute.id}`, outsider, 'GET', undefined, 403);
  ok('role and object-ownership checks on real API');
  // Screens and horizontal overflow: all three roles, both themes, phone/tablet widths.
  const routesC = [
    '/earnings',
    '/favorites',
    '/messages',
    '/notifications',
    '/reviews',
    '/disputes',
    '/schedule',
    '/vacancies',
  ];
  for (const width of [320, 390, 768, 1024]) {
    await c.setViewportSize({ width, height: 900 });
    for (const path of routesC) {
      await goto(c, path);
      await c.evaluate(() => document.fonts.ready);
      const overflow = await c.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      assert.equal(overflow, false, `horizontal overflow at ${width}: ${path}`);
    }
    await goto(c, `/messages/${conv.id}`);
    assert.equal(
      await c.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
      false,
    );
    if (width === 390) {
      const composer = await c.locator('.message-composer').boundingBox();
      const bottomNav = await c.locator('.workspace-bottom-nav').boundingBox();
      assert.ok(
        composer && bottomNav && composer.y + composer.height <= bottomNav.y,
        'mobile composer must stay above bottom navigation',
      );
      await shot(c, '08-mobile-chat');
      await goto(c, '/earnings');
      await shot(c, '09-mobile-earnings');
    }
  }
  for (const [page, routes] of [
    [
      e,
      [
        '/employer',
        '/employer/applications',
        '/verification',
        '/messages',
        '/reviews',
        '/disputes',
      ],
    ],
    [a, ['/admin/verifications', '/admin/disputes', '/admin/companies', '/admin/users']],
  ]) {
    await page.setViewportSize({ width: 390, height: 900 });
    for (const path of routes) {
      await goto(page, path);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1),
        false,
        `mobile overflow ${path}`,
      );
    }
  }
  await c.setViewportSize({ width: 1440, height: 1000 });
  await goto(c, '/earnings');
  await c.locator('.workspace-topbar .theme-toggle').click();
  await expect(c.locator('html')).toHaveAttribute('data-theme', 'dark');
  await shot(c, '10-dark-earnings');
  await goto(a, '/admin/verifications');
  await shot(a, '11-mobile-admin');
  ok('320/390/768/1024px layouts, three roles, bottom navigation and dark theme');
  // Keep the closed vacancy in favorites, while preventing another application.
  await request(`/vacancies/${vacancy.id}/close`, employer, 'POST');
  await goto(c, '/favorites');
  await expect(c.locator('.vacancy-card').filter({ hasText: vacancy.title })).toContainText(
    'Вакансия закрыта или снята',
  );
  ok('closed vacancy retained in favorites');
  assert.deepEqual(errors, [], 'browser uncaught exceptions');
  await writeFile(
    resolve(output, 'result.json'),
    JSON.stringify(
      {
        checks,
        uncaughtErrors: errors,
        viewportWidths: [320, 390, 768, 1024],
        timestamp: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  console.log(`${checks.length} real API/browser scenarios passed`);
} catch (error) {
  for (let i = 0; i < contexts.length; i++) {
    const p = contexts[i].pages()[0];
    if (p)
      await p
        .screenshot({
          path: resolve(output, `failure-${i}.png`),
          fullPage: true,
        })
        .catch(() => {});
  }
  throw error;
} finally {
  await browser.close();
}
