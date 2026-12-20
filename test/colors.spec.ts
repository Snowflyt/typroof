import path from 'node:path';

import { expect, it } from 'vitest';

// Typroof reads whether the terminal has colors once it loads, so make it have colors first
process.env.FORCE_COLOR = '1';
const { createTyproofProject } = await import('typroof');

const ansi = '\u001b[';

// `colors` defaults to `false`
it.each([
  [undefined, false],
  [true, true],
])('should color the messages with `colors: %s`: %s', (colors, colored) => {
  const project = createTyproofProject({
    cwd: path.join(import.meta.dirname, 'fixtures/project'),
    testFiles: 'fail.proof.ts',
    check: true,
    checkFiles: 'type-error.ts',
    colors,
  });

  const [test] = project.checkTestFile(project.testFiles[0]!).rootGroupResult.children;
  const [assertion] = test && 'assertionResults' in test ? test.assertionResults : [];
  expect(assertion?.pass).toBe(false);
  expect(assertion && !assertion.pass && assertion.errorMessage.includes(ansi)).toBe(colored);

  const messages = project.performTypeCheck(project.checkFiles[0]!);
  expect(messages).not.toEqual([]);
  expect(messages.join('\n').includes(ansi)).toBe(colored);
});
