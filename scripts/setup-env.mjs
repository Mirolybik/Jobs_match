import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const path = resolve(root, '.env');
if (existsSync(path)) {
  console.log('.env уже существует. Сохранили текущие настройки.');
} else {
  let text = readFileSync(resolve(root, '.env.example'), 'utf8');
  text = text
    .replace(/^JWT_ACCESS_SECRET=.*$/m, 'JWT_ACCESS_SECRET=' + randomBytes(48).toString('hex'))
    .replace(/^JWT_REFRESH_SECRET=.*$/m, 'JWT_REFRESH_SECRET=' + randomBytes(48).toString('hex'));
  writeFileSync(path, text, { mode: 0o600 });
  console.log('Создан .env с новыми случайными JWT-секретами.');
}
const front = resolve(root, 'frontend/.env.local');
if (!existsSync(front))
  writeFileSync(front, readFileSync(resolve(root, 'frontend/.env.example'), 'utf8'));
console.log('Настройки фронтенда готовы.');
