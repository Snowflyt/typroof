import { fileURLToPath } from 'node:url';

import type * as ts from 'typescript';

import { getExportedSymbols } from './ts-utils.ts';

/**
 * Group test cases.
 */
export function describe(name: string, fn: () => void | Promise<void>) {}

/**
 * Alias for `describe`.
 *
 * @see {@link describe}
 */
export function suite(name: string, fn: () => void | Promise<void>) {
  describe(name, fn);
}

/**
 * Create a test case.
 */
export function test(name: string, fn: () => void | Promise<void>) {}

/**
 * Alias for `test`.
 *
 * @see {@link test}
 */
export function it(name: string, fn: () => void | Promise<void>) {
  test(name, fn);
}

// The TypeScript program sees the source in development and the declaration file once built
const currentFilePathName = fileURLToPath(import.meta.url).replace(/\.js$/, '.d.ts');

export const getTestSymbols = ({
  program,
  typeChecker,
}: {
  program: ts.Program;
  typeChecker: ts.TypeChecker;
}) =>
  getExportedSymbols({
    program,
    typeChecker,
    modulePath: currentFilePathName,
    symbolNames: ['describe', 'suite', 'test', 'it'],
  });
