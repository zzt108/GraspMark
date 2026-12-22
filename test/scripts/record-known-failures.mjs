// Records today's results of the product rules in test/records/ instead of judging them.
// Run it on purpose only and review the change with git diff. An error leaves the records as they were.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
const result = spawnSync(process.execPath, [vitest, 'run', '--project', 'rules', '--no-file-parallelism'], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  env: { ...process.env, GRASPMARK_RECORD_KNOWN_FAILURES: '1' },
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
