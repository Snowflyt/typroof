import path from 'node:path';

import { expect, it } from 'vitest';

import typroof, { summary } from 'typroof';

it('should recognize `@ts-expect-error` only where TypeScript does', async () => {
  const [result] = await typroof({
    cwd: path.join(import.meta.dirname, 'fixtures/error'),
    config: false,
    testFiles: 'directives.proof.tsx',
  });
  expect(summary([result!.rootGroupResult])).toMatchObject({ testCount: 10, testFailed: 0 });
});
