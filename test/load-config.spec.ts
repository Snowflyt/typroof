import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, expect, it } from 'vitest';

import { loadConfig } from '../src/load-config.ts';

let cwd: string;
beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'typroof-config-'));
});
afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

const write = (name: string, code: string) => fs.writeFileSync(path.join(cwd, name), code);

it.each([
  ['typroof.config.ts', 'export default { check: true as boolean };'],
  ['typroof.config.mts', 'export default { check: true as boolean };'],
  ['typroof.config.cts', 'module.exports = { check: true };'],
  ['typroof.config.js', 'export default { check: true };'],
  ['typroof.config.mjs', 'export default { check: true };'],
  ['typroof.config.cjs', 'module.exports = { check: true };'],
])('should load %s', async (name, code) => {
  write(name, code);
  await expect(loadConfig({ cwd })).resolves.toEqual({ check: true });
});

it('should give an empty config without a config file', async () => {
  await expect(loadConfig({ cwd })).resolves.toEqual({});
});

it('should resolve a relative config path against `cwd`', async () => {
  write('custom.config.ts', 'export default { check: true };');
  await expect(loadConfig({ cwd, configPath: 'custom.config.ts' })).resolves.toEqual({
    check: true,
  });
});

it('should read a changed TypeScript config file again', async () => {
  write('typroof.config.ts', 'export default { check: true };');
  await expect(loadConfig({ cwd })).resolves.toEqual({ check: true });
  write('typroof.config.ts', 'export default { check: false };');
  await expect(loadConfig({ cwd })).resolves.toEqual({ check: false });
});

it('should reject a missing config file', async () => {
  await expect(loadConfig({ cwd, configPath: 'missing.ts' })).rejects.toThrow(
    expect.objectContaining({
      name: 'TyproofError',
      message: expect.stringMatching(/^Cannot find config file/),
    }),
  );
});

it.each([
  ['typroof.config.cts', 'module.exports = null;'],
  ['typroof.config.ts', 'export const check = true;'],
  ['typroof.config.mjs', 'export default [];'],
])('should reject %s without a config as its default export', async (name, code) => {
  write(name, code);
  await expect(loadConfig({ cwd })).rejects.toThrow(
    expect.objectContaining({
      name: 'TyproofError',
      message: expect.stringMatching(/does not have a config as its default export/),
    }),
  );
});
