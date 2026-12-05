import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const backend = resolve(root, 'backend');
const envPath = resolve(backend, '.env');

if (existsSync(envPath)) {
  console.log('backend/.env уже существует. Сохранили текущие настройки.');
} else {
  let text = readFileSync(resolve(backend, '.env.example'), 'utf8');
  text = text
    .replace(/^JWT_ACCESS_SECRET=.*$/m, 'JWT_ACCESS_SECRET=' + randomBytes(48).toString('hex'))
    .replace(/^JWT_REFRESH_SECRET=.*$/m, 'JWT_REFRESH_SECRET=' + randomBytes(48).toString('hex'));
  writeFileSync(envPath, text, { mode: 0o600 });
  console.log('Создан backend/.env с новыми случайными JWT-секретами.');
}

const front = resolve(root, 'frontend/.env.local');
if (!existsSync(front))
  writeFileSync(front, readFileSync(resolve(root, 'frontend/.env.example'), 'utf8'));
console.log('Настройки фронтенда готовы.');
