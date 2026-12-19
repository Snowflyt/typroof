import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { createJiti } from 'jiti';

import type { Config } from './config.ts';
import { TyproofError } from './errors/index.ts';

// In order of priority
const CONFIG_FILE_NAMES = ['.ts', '.mts', '.cts', '.js', '.mjs', '.cjs'].map(
  (ext) => `typroof.config${ext}`,
);

/**
 * Load the config file at `configPath`, or the `typroof.config.*` file in `cwd` when no path is
 * given.
 * @returns The config, which is empty when no path is given and `cwd` has no config file.
 */
export const loadConfig = async ({
  configPath,
  cwd,
}: {
  cwd: string;
  configPath?: string;
}): Promise<Config> => {
  const file =
    configPath ?
      path.resolve(cwd, configPath)
    : CONFIG_FILE_NAMES.map((name) => path.resolve(cwd, name)).find((file) => fs.existsSync(file));
  if (!file) return {};
  if (!fs.existsSync(file)) throw new TyproofError(`Cannot find config file "${file}"`);

  // `import()` gives a CommonJS file's `module.exports` as the default export
  const module: { default?: unknown } =
    /\.[cm]?ts$/.test(file) ? await importTypeScript(file) : await import(pathToFileURL(file).href);
  if (
    typeof module.default !== 'object' ||
    module.default === null ||
    Array.isArray(module.default)
  )
    throw new TyproofError(`Config file "${file}" does not have a config as its default export`);
  return module.default;
};

/**
 * Import a TypeScript file with jiti. jiti also runs the TypeScript that the file imports and
 * resolves imports as a bundler does, so that the file can import a package that is only
 * TypeScript source, e.g., a plugin of the same workspace.
 * @returns The module namespace of the file, as `import()` gives it.
 */
const importTypeScript = async (file: string): Promise<{ default?: unknown }> => {
  // With `interopDefault`, a module without a default export would be its own default export
  const module = await createJiti(file, {
    interopDefault: false,
    moduleCache: false,
    tsconfigPaths: true,
  }).import<
    | {
        __esModule?: boolean;
        default?: unknown;
      }
    | null
    | undefined
  >(file);
  // jiti turns an ES module into a CommonJS one marked with `__esModule`. Of a file that is
  // CommonJS already, it gives `module.exports`.
  return module?.__esModule ? module : { default: module };
};
