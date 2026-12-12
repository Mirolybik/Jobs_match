import 'dotenv/config';
import { DEMO_ACCOUNTS } from './demo-accounts.mjs';

const base = (
  process.env.DEMO_CHECK_API_URL ||
  `http://127.0.0.1:${process.env.PORT || 3000}/${process.env.API_PREFIX || 'api/v1'}`
).replace(/\/$/, '');
let failed = false;
for (const account of DEMO_ACCOUNTS) {
  try {
    const r = await fetch(base + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: account.email, password: account.password }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await r.json();
    const valid = r.ok && data.user?.role === account.role && data.user?.status === 'ACTIVE';
    console.log(
      `${valid ? 'OK' : 'FAIL'} ${account.email}: HTTP ${r.status} ${data.user?.role || data.message || ''}`,
    );
    if (!valid) failed = true;
    if (valid && data.tokens?.refreshToken) {
      await fetch(base + '/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: data.tokens.refreshToken }),
        signal: AbortSignal.timeout(10000),
      });
    }
  } catch (e) {
    failed = true;
    console.log(`FAIL ${account.email}: ${e.message}`);
  }
}
if (failed) {
  console.log(
    'Проверка входа не пройдена. Выполните npm run db:seed в этом же app и повторите npm run demo:check.',
  );
  process.exitCode = 1;
} else console.log('Вход всех трёх ролей подтверждён через запущенный API.');
