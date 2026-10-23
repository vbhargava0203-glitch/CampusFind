import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
let count = 0;
for (const folder of ['src', 'public/js', 'scripts', 'tests']) {
  for (const file of fs.readdirSync(folder).filter(f => f.endsWith('.js'))) {
    const result = spawnSync(process.execPath, ['--check', path.join(folder, file)], { encoding: 'utf8' });
    if (result.status) { console.error(result.stderr); process.exit(1); }
    count++;
  }
}
console.log(`${count} JavaScript files passed syntax checks.`);
