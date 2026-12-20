import type { Config } from './config.ts';
import { TypeCheckError } from './errors/index.ts';
import { loadConfig } from './load-config.ts';
import type { CheckResult } from './runtime/index.ts';
import { createTyproofProject } from './runtime/index.ts';

/**
 * Options of {@linkcode typroof}. Those it shares with the config file take priority over the
 * config file, except `plugins`, which are added to the plugins of the config file.
 */
export interface TyproofOptions extends Config {
  /**
   * The directory to run in: the config file and `tsconfig.json` are looked for here, and relative
   * paths and globs are resolved against it.
   * @default process.cwd()
   */
  cwd?: string;
  /**
   * Whether to include ANSI color codes in check results and type check messages.
   * @default false
   */
  colors?: boolean;
  /**
   * The path to the config file, or `false` to not load one.
   * @default The `typroof.config.{ts,mts,cts,js,mjs,cjs}` file in `cwd`, if there is one
   */
  config?: string | false;
}

/**
 * Check all type test files of a project.
 * @param options Options for checking the type test files.
 * @returns
 *
 * @throws {TyproofError} If there is a problem with the project, config, or plugins.
 * @throws {TypeCheckError} If the type check fails.
 */
export async function typroof(options: TyproofOptions = {}): Promise<CheckResult[]> {
  const { colors, config: configPath, cwd = process.cwd(), ...overrides } = options;

  const config = configPath === false ? {} : await loadConfig({ cwd, configPath });
  const project = createTyproofProject({
    ...config,
    ...(Object.fromEntries(
      Object.entries<unknown>(overrides).filter(([, value]) => value !== undefined),
    ) as Partial<Config>),
    cwd,
    colors,
    plugins: (config.plugins ?? []).concat(overrides.plugins ?? []),
  });

  // Program-wide errors (e.g., in tsconfig.json) are reported for every file, so deduplicate them
  const messages = Array.from(new Set(project.checkFiles.flatMap(project.performTypeCheck)));
  if (messages.length > 0) throw new TypeCheckError(messages);

  return project.testFiles.map(project.checkTestFile);
}
