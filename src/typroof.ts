import { loadConfig } from './config-helpers.ts';
import type { Config } from './config.ts';
import { TypeCheckError } from './errors/index.ts';
import type { CheckResult } from './runtime/index.ts';
import { createTyproofProject } from './runtime/index.ts';

/**
 * Check all type test files in the current working directory.
 * @param options Options for checking the type test files.
 * @returns
 *
 * @throws {TypeCheckError} If the type check fails.
 */
export async function typroof(options?: Config & { cwd?: string }): Promise<CheckResult[]> {
  const cwd = options?.cwd ?? process.cwd();

  const config = await loadConfig({ cwd });
  const project = createTyproofProject({
    ...config,
    ...options,
    cwd,
    plugins: (config.plugins ?? []).concat(options?.plugins ?? []),
  });

  // Program-wide errors (e.g., in tsconfig.json) are reported for every file, so deduplicate them
  const messages = Array.from(new Set(project.checkFiles.flatMap(project.performTypeCheck)));
  if (messages.length > 0) throw new TypeCheckError(messages);

  return project.testFiles.map(project.checkTestFile);
}
