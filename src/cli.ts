#!/usr/bin/env node
import meow from 'meow';

import { TypeCheckError, TyproofError } from './errors/index.ts';
import type { CheckResult } from './runtime/index.ts';
import { formatGroupResult, formatSummary, summary } from './runtime/index.ts';
import { typroof } from './typroof.ts';
import { terminalHasColors } from './utils/color-context.ts';

const cli = meow(
  `
  Usage
    $ typroof [path]

    The given directory must contain a \`tsconfig.json\`

  Info
    --help           Display help text
    --version        Display version info

  Options
    --files      -f  Glob of files to test         [Default: '/path/proof/**/*.{ts,tsx}' or '/**/*.proof.{ts,tsx}']
    --config     -c  Path to a typroof config file [Default: '/path/typroof.config.{ts,mts,cts,js,mjs,cjs}']
    --project    -p  Path to a tsconfig file to use for the project [Default: '/path/tsconfig.json']
    --check          Perform a type check on test files before running tests [Default: false]
    --check-files    Include files to type check   [Default: all test files]

  Examples
    $ typroof /path/to/project

    $ typroof --files /test/some/folder/*.ts --files /test/other/folder/*.tsx

    $ typroof --config ../typroof.config.ts

    $ typroof

      ❯ proof/string-utils.ts (2)
        ✓ Append
        ❯ Prepend (1)
          × should prepend a string to another
            ❯ proof/string-utils.ts:12:12
              Expect Prepend<'foo', 'bar'> to equal "foobar", but got "barfoo".

       Test Files  1 failed (1)
            Tests  1 failed | 1 passed (2)
         Start at  16:47:54
         Duration  19ms
`,
  {
    booleanDefault: undefined,
    flags: {
      files: {
        type: 'string',
        shortFlag: 'f',
        isMultiple: true,
      },
      config: {
        type: 'string',
        shortFlag: 'c',
      },
      project: {
        type: 'string',
        shortFlag: 'p',
      },
      check: {
        type: 'boolean',
      },
      checkFiles: {
        type: 'string',
        isMultiple: true,
      },
    },
    importMeta: import.meta,
  },
);

const { check, checkFiles, config, files: testFiles, project: tsConfigFilePath } = cli.flags;

const startedAt = new Date();
let results: CheckResult[];
try {
  results = await typroof({
    cwd: cli.input[0] ?? process.cwd(),
    colors: terminalHasColors,
    config,
    testFiles: testFiles?.length ? testFiles : undefined,
    tsConfigFilePath,
    check,
    checkFiles: checkFiles?.length ? checkFiles : undefined,
  });
} catch (error) {
  // Anything else is a bug, of Typroof or of a plugin, and keeps its stack trace
  if (!(error instanceof TyproofError)) throw error;

  if (error instanceof TypeCheckError) error.messages.forEach((message) => console.log(message));
  else console.error(`Error: ${error.message}`);
  process.exit(1);
}
const finishedAt = new Date();

for (const result of results) {
  console.log(formatGroupResult(result.rootGroupResult));
  console.log();
}

const groups = results.map((r) => r.rootGroupResult);
console.log(formatSummary({ groups, startedAt, finishedAt }));

if (summary(groups).testFailed > 0) {
  console.log();
  process.exit(1);
}
