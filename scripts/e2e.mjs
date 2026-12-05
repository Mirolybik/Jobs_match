import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import dotenv from 'dotenv';
const root = resolve(import.meta.dirname, '..');
const testEnv = { ...process.env, ...dotenv.parse(readFileSync(resolve(root, '.env.test'))) };
const commands = [
  [process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy']],
  [process.execPath, ['node_modules/@nestjs/cli/bin/nest.js', 'build']],
  [process.execPath, ['--test', 'test/app.e2e.test.mjs']],
];
for (const [cmd, args] of commands) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', env: testEnv });
  if (r.status !== 0) process.exit(r.status || 1);
}
