import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const envFile = resolve(root, 'backend/.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const api = process.env.DOCTOR_API_URL || 'http://127.0.0.1:' + (process.env.BACKEND_PORT || process.env.PORT || 3000);
const web = process.env.DOCTOR_WEB_URL || 'http://127.0.0.1:' + (process.env.WEB_PORT || 5173);
const prefix = (process.env.API_PREFIX || 'api/v1').replace(/^\/+|\/+$/g, '');
let failed = false;
for (const [label, url, expected] of [
  ['API + PostgreSQL', api + '/' + prefix + '/health', 'health'],
  ['Интерфейс', web + '/', 'html'],
  ['Прокси интерфейс → API → PostgreSQL', web + '/' + prefix + '/health', 'health'],
  ['Маршрут авторизации через интерфейс', web + '/' + prefix + '/auth/me', 'unauthorized'],
]) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const type = r.headers.get('content-type') || '';
    const data = type.includes('application/json') ? await r.json() : null;
    const ok = expected === 'health' ? r.ok && data?.status === 'ok' && data?.database === 'up'
      : expected === 'html' ? r.ok && type.includes('text/html')
        : r.status === 401 && data?.code === 'UNAUTHORIZED';
    console.log((ok ? 'OK ' : 'FAIL ') + label + ': HTTP ' + r.status + ' (' + url + ')');
    if (!ok) failed = true;
  } catch {
    console.log('FAIL ' + label + ': нет ответа (' + url + ')');
    failed = true;
  }
}
if (failed) {
  console.log('\nDocker: docker compose --env-file backend/.env ps; docker compose --env-file backend/.env logs --tail=80 app');
  console.log('Локально: запустите PostgreSQL, миграции и API по README.md. Один frontend не запускает API.');
  process.exitCode = 1;
} else console.log('\nСвязь интерфейса с API и PostgreSQL подтверждена. Вход проверяется реальными учётными данными.');
