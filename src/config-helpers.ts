import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import * as esbuild from 'esbuild';
import { getTsconfig } from 'get-tsconfig';

import type { ValidatorRegistry } from './assertions/assert.ts';
import { registerAnalyzer } from './assertions/matcher.ts';
import type { Config } from './config.ts';
import { omit } from './utils/object.ts';

const CONFIG_BASE_NAME = 'typroof.config';
const SUPPORTED_EXTENSIONS = ['.ts', '.mts', '.cts', '.js', '.mjs', '.cjs'];

export const loadConfig = async ({
  configPath,
  cwd = process.cwd(),
}: { cwd?: string; configPath?: string } = {}): Promise<Omit<Config, 'plugins'>> => {
  const candidatePaths =
    configPath ?
      [path.join(cwd, configPath)]
    : SUPPORTED_EXTENSIONS.map((ext) => path.join(cwd, `${CONFIG_BASE_NAME}${ext}`));
  const tsConfig = getTsconfig(path.join(cwd, 'tsconfig.json')) ?? {};

  for (const configPath of candidatePaths) {
    const ext = path.extname(configPath);
    if (fs.existsSync(configPath)) {
      // `import()` gives a CommonJS file's `module.exports` as the default export
      const config: Config =
        ext === '.ts' || ext === '.mts' || ext === '.cts' ?
          await compileConfig({ configPath, tsConfig })
        : (await import(pathToFileURL(configPath).href)).default;

      if (config.plugins) {
        for (const plugin of config.plugins) {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          if (plugin.analyzers)
            for (const [key, analyzer] of Object.entries(plugin.analyzers))
              registerAnalyzer(key as keyof ValidatorRegistry, analyzer);
        }

        return omit(config, 'plugins');
      }

      return config;
    }
  }

  return {};
};

export const compileConfig = async ({
  configPath,
  tsConfig,
}: {
  configPath: string;
  tsConfig: object;
}): Promise<Config> => {
  const result = await esbuild.build({
    entryPoints: [configPath],
    bundle: true,
    platform: 'node',
    format: 'esm',
    tsconfigRaw: tsConfig,
    write: false,
  });

  const { outputFiles } = result;
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (outputFiles && outputFiles.length > 0) {
    const code = outputFiles[0]!.text;
    const encodedCode = encodeURIComponent(code);
    const moduleUrl = `data:text/javascript;charset=utf-8,${encodedCode}`;
    // The bundle is ESM for every input: esbuild turns a `.cts` file's `module.exports` into the
    // default export
    return (await import(moduleUrl)).default;
  } else {
    throw new Error('No output from esbuild.');
  }
};
