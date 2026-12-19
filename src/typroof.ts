import path from 'node:path';

import { registerBuiltinAnalyzers } from './assertions/assert.ts';
import { loadConfig } from './config-helpers.ts';
import type { Config } from './config.ts';
import type { CheckResult } from './runtime/index.ts';
import { createTyproofProject } from './runtime/index.ts';

class TypeCheckError extends Error {
  public readonly messages: readonly string[];

  constructor(messages: readonly string[]) {
    super('Type check failed:\n' + messages.map((m) => `  * ${m}`).join('\n'));
    this.name = 'TypeCheckError';
    this.messages = messages;
  }
}

/**
 * Check all type test files in the current working directory.
 * @param options Options for checking the type test files.
 * @returns
 *
 * @throws {TypeCheckError} If the type check fails.
 */
export async function typroof(options?: Config & { cwd?: string }): Promise<CheckResult[]> {
  const cwd = options?.cwd ?? process.cwd();

  registerBuiltinAnalyzers();
  const project = createTyproofProject({
    tsConfigFilePath: path.join(cwd, 'tsconfig.json'),
    ...(await loadConfig({ cwd })),
    ...options,
    cwd,
  });

  // Program-wide errors (e.g., in tsconfig.json) are reported for every file, so deduplicate them
  const messages = Array.from(new Set(project.checkFiles.flatMap(project.performTypeCheck)));
  if (messages.length > 0) throw new TypeCheckError(messages);

  return project.testFiles.map(project.checkTestFile);
}
