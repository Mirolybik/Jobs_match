import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer as createTcpServer } from 'node:net';

const root = resolve(import.meta.dirname, '..');
const backendDir = resolve(root, 'backend');
process.chdir(root);
if (!existsSync(resolve(backendDir, '.env'))) {
  console.error('Нет backend/.env. Сначала выполните npm run setup:env.');
  process.exit(1);
}
process.loadEnvFile(resolve(backendDir, '.env'));
const env = { ...process.env };
const backendPort = Number(env.BACKEND_PORT || env.PORT || 3000);
const args = process.argv.slice(2);
const portArgument = args.indexOf('--port');
const webPort = Number((portArgument >= 0 ? args[portArgument + 1] : undefined) || env.WEB_PORT || 5173);
const prefix = (env.API_PREFIX || 'api/v1').replace(/^\/+|\/+$/g, '');
let frontend, backend, activeCommand;
let stopping = false;

async function stop() {
  if (stopping) return;
  stopping = true;
  await frontend?.close();
  activeCommand?.kill('SIGTERM');
  backend?.kill('SIGTERM');
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { void stop(); });

async function assertFree(port) {
  const server = createTcpServer();
  await new Promise((ok, fail) => {
    server.once('error', () => fail(new Error('Порт ' + port + ' занят. Остановите прежний API, Vite или контейнер перед npm run dev.')));
    server.listen(port, '127.0.0.1', () => server.close(ok));
  });
}
function runNode(file, args) {
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, [resolve(backendDir, file), ...args], { cwd: backendDir, env, stdio: 'inherit' });
    activeCommand = child;
    child.once('error', fail);
    child.once('exit', (code) => {
      activeCommand = undefined;
      code === 0 && !stopping ? ok() : fail(new Error(file + ': команда завершилась с кодом ' + code));
    });
  });
}
try {
  await assertFree(backendPort);
  await assertFree(webPort);
  console.log('1/4 Генерация Prisma Client');
  await runNode('node_modules/prisma/build/index.js', ['generate']);
  console.log('2/4 Применение миграций. PostgreSQL должен быть запущен (docker compose --env-file backend/.env up -d db).');
  await runNode('node_modules/prisma/build/index.js', ['migrate', 'deploy']);
  console.log('3/4 Сборка API из текущих исходников');
  await runNode('node_modules/@nestjs/cli/bin/nest.js', ['build']);
  backend = spawn(process.execPath, ['dist/main.js'], { cwd: backendDir, stdio: 'inherit', env: { ...env, PORT: String(backendPort) } });
  let backendStopped = false;
  backend.once('error', (error) => { backendStopped = true; console.error(error.message); });
  backend.once('exit', (code) => {
    backendStopped = true;
    if (!stopping) {
      console.error('API остановлен, код ' + code + '. Смотрите сообщение выше. Диагностика: npm run doctor');
      process.exitCode = 1;
      void stop();
    }
  });
  console.log('4/4 Ожидание API и базы данных');
  let healthy = false;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !backendStopped && !stopping) {
    try {
      const response = await fetch('http://127.0.0.1:' + backendPort + '/' + prefix + '/health', { signal: AbortSignal.timeout(2000) });
      const data = await response.json();
      if (response.ok && data.status === 'ok' && data.database === 'up') { healthy = true; break; }
    } catch { /* API is starting. */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!healthy || stopping) throw new Error('API не готов. Проверьте PostgreSQL, DATABASE_URL и сообщения сервера выше.');
  process.env.API_PROXY_TARGET = 'http://127.0.0.1:' + backendPort;
  const { createServer } = await import(pathToFileURL(resolve(root, 'frontend/node_modules/vite/dist/node/index.js')).href);
  frontend = await createServer({
    root: resolve(root, 'frontend'),
    configFile: resolve(root, 'frontend/vite.config.ts'),
    server: { port: webPort, host: '127.0.0.1', strictPort: true },
  });
  if (stopping) { await frontend.close(); throw new Error('Запуск остановлен.'); }
  await frontend.listen();
  console.log('\nAPI и PostgreSQL готовы. Откройте интерфейс:');
  frontend.printUrls();
} catch (error) {
  if (!stopping) { console.error(error.message); process.exitCode = 1; }
  await stop();
}
