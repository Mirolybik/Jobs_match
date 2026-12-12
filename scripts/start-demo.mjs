import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const env = { ...process.env, VITE_SHOW_DEMO_ACCOUNTS: 'true' };
function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`Команда завершилась с кодом ${result.status}: ${args.join(' ')}`);
}
function dockerExecutable() {
  const candidates = ['docker'];
  if (process.platform === 'win32') {
    if (env.ProgramFiles)
      candidates.push(join(env.ProgramFiles, 'Docker', 'Docker', 'resources', 'bin', 'docker.exe'));
    if (env.LOCALAPPDATA) {
      candidates.push(
        join(env.LOCALAPPDATA, 'Programs', 'DockerDesktop', 'resources', 'bin', 'docker.exe'),
      );
      candidates.push(
        join(env.LOCALAPPDATA, 'Programs', 'Docker', 'Docker', 'resources', 'bin', 'docker.exe'),
      );
    }
  }
  for (const candidate of candidates) {
    if (spawnSync(candidate, ['--version'], { stdio: 'ignore' }).status === 0) return candidate;
  }
  throw new Error(
    'Не найдена команда Docker. Установите Docker Desktop или добавьте его resources\\bin в PATH.',
  );
}
try {
  run(process.execPath, ['scripts/setup-env.mjs']);
  const frontendEnv = resolve(root, 'frontend/.env.local');
  const text = existsSync(frontendEnv) ? readFileSync(frontendEnv, 'utf8') : '';
  writeFileSync(
    frontendEnv,
    /^VITE_SHOW_DEMO_ACCOUNTS=/m.test(text)
      ? text.replace(/^VITE_SHOW_DEMO_ACCOUNTS=.*$/m, 'VITE_SHOW_DEMO_ACCOUNTS=true')
      : text + '\nVITE_SHOW_DEMO_ACCOUNTS=true\n',
  );
  const docker = dockerExecutable();
  run(docker, ['info', '--format', '{{.ServerVersion}}']);
  const compose = ['compose', '--env-file', 'backend/.env'];
  console.log('\n1/4 Сборка и запуск db, app, web');
  run(docker, [
    ...compose,
    'up',
    '-d',
    '--build',
    '--wait',
    '--wait-timeout',
    '180',
    'db',
    'app',
    'web',
  ]);
  console.log('\n2/4 Подготовка трёх заполненных учебных аккаунтов');
  run(docker, [...compose, 'exec', '-T', 'app', 'npm', 'run', 'db:seed']);
  console.log('\n3/4 Проверка входа соискателя, работодателя и администратора');
  run(docker, [...compose, 'exec', '-T', 'app', 'npm', 'run', 'demo:check']);
  console.log('\n4/4 Проверка сайта и прокси');
  env.DOCTOR_API_URL = 'http://127.0.0.1:3000';
  env.DOCTOR_WEB_URL = 'http://127.0.0.1:5173';
  run(process.execPath, ['scripts/doctor.mjs']);
  console.log('\nГотово: http://localhost:5173/');
  console.log('В окне входа откройте «Тестовые аккаунты для демонстрации» и выберите роль.');
  console.log('Соискатель: anna@jobsmatch.ru / Candidate123');
  console.log('Работодатель: hr@ritm.ru / Employer123');
  console.log('Администратор: admin@jobsmatch.ru / Admin12345');
} catch (error) {
  console.error('\nДемонстрационный запуск не завершён: ' + error.message);
  console.error('Убедитесь, что Docker Desktop запущен, и прочитайте ошибку выше.');
  process.exitCode = 1;
}
