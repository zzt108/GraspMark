// Regenerates .doc/rules-overview.md: runs the Meta steps with UPDATE_RULES_OVERVIEW=1.
// A script, because an inline environment variable in an npm script fails on Windows.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
const result = spawnSync(process.execPath, [vitest, 'run', 'features/steps/Meta.steps.ts'], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  env: { ...process.env, UPDATE_RULES_OVERVIEW: '1' },
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
