import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expect, it } from 'vitest';

// The config file of the fixture sets `check: true` and checks `type-error.ts`
const cli = (...args: string[]) =>
  spawnSync(
    process.execPath,
    [
      ...(process.features.typescript ? [] : ['--experimental-strip-types']),
      path.join(import.meta.dirname, '../src/cli.ts'),
      path.join(import.meta.dirname, 'fixtures/project'),
      ...args,
    ],
    { encoding: 'utf8' },
  );

it('should take the options of the config file', () => {
  const { status, stdout } = cli();
  expect(stdout).toContain('TS2322');
  expect(status).toBe(1);
});

it('should let `--no-check` override `check: true`', () => {
  expect(cli('--no-check').status).toBe(0);
});

// Vitest runs `import()` of the sources itself, so only the CLI loads a JS config as Node.js does
it('should load a JS config file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typroof-cli-'));
  try {
    const config = path.join(dir, 'typroof.config.mjs');
    fs.writeFileSync(config, "export default { testFiles: 'pass.proof.ts' };");
    expect(cli('--config', config).status).toBe(0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
