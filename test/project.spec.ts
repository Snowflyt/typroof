import path from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Plugin } from 'typroof';
import typroof, { createTyproofProject } from 'typroof';

const cwd = path.join(import.meta.dirname, 'fixtures/project');

describe('tsconfig.json', () => {
  it('should load the one in `cwd` with the declaration files it lists', async () => {
    await expect(
      typroof({ cwd, config: false, testFiles: 'pass.proof.ts', check: true }),
    ).resolves.toHaveLength(1);
  });

  // The relative path is resolved against `cwd`, or the file is not found
  it('should report the errors of a relative `tsConfigFilePath`', async () => {
    await expect(
      typroof({
        cwd,
        config: false,
        testFiles: 'pass.proof.ts',
        tsConfigFilePath: 'tsconfig.bad.json',
        check: true,
      }),
    ).rejects.toThrow(
      expect.objectContaining({
        name: 'TypeCheckError',
        message: expect.stringMatching(/notAnOption/),
      }),
    );
  });
});

describe('Files', () => {
  // `notes.txt` matches, but TypeScript does not load it
  it('should reject test files that TypeScript does not load', async () => {
    await expect(typroof({ cwd, config: false, testFiles: 'notes.txt' })).rejects.toThrow(
      expect.objectContaining({
        name: 'TyproofError',
        message: expect.stringMatching(/^No test files/),
      }),
    );
  });

  it('should reject files to check that TypeScript does not load', async () => {
    await expect(
      typroof({
        cwd,
        config: false,
        testFiles: 'pass.proof.ts',
        check: true,
        checkFiles: 'notes.txt',
      }),
    ).rejects.toThrow(
      expect.objectContaining({
        name: 'TyproofError',
        message: expect.stringMatching(/^No files to check/),
      }),
    );
  });

  // On Windows, TypeScript names `b.proof.ts` as `a.proof.ts` imports it, `B.proof.ts`
  it('should find test files imported with different case', () => {
    const project = createTyproofProject({ cwd, testFiles: 'case/*.proof.ts' });
    expect(project.testFiles).toHaveLength(2);
  });
});

describe('Plugins', () => {
  const plugin = (name: string) => ({ name, analyzers: { beFoo: () => {} } }) as unknown as Plugin;

  it('should run the plugins of the config file more than once', async () => {
    for (let i = 0; i < 2; ++i) {
      const [result] = await typroof({ cwd, check: false });
      expect(result?.project.analyzers.has('beFoo')).toBe(true);
    }
  });

  // The config file has a plugin `typroof-plugin-foo` that defines `beFoo`
  it('should add the plugins of the config file to the given ones', async () => {
    await expect(typroof({ cwd, plugins: [plugin('typroof-plugin-bar')] })).rejects.toThrow(
      expect.objectContaining({
        name: 'TyproofError',
        message:
          "Plugins 'typroof-plugin-foo' and 'typroof-plugin-bar' both define the matcher 'beFoo'",
      }),
    );
  });
});
