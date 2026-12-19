// Запуск обоих серверов одной командой из корня проекта: npm run dev
// Использует только встроенные модули Node — ничего доустанавливать не нужно.
import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function start(name, cwd) {
  const child = spawn(npm, ['run', 'dev'], {
    cwd,
    stdio: 'inherit',
    // npm.cmd на Windows — это bat-скрипт, поэтому нужен shell
    shell: process.platform === 'win32',
  });
  child.on('exit', (code) => {
    console.log(`[${name}] процесс завершился, код ${code ?? 0}`);
  });
  return child;
}

const children = [start('server', 'server'), start('client', 'client')];

// Ctrl+C в терминале — гасим оба процесса
process.on('SIGINT', () => {
  for (const c of children) c.kill();
  process.exit(0);
});
