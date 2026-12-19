#!/usr/bin/env node
import path from 'node:path';

import meow from 'meow';

import { registerBuiltinAnalyzers } from './assertions/assert.ts';
import { loadConfig } from './config-helpers.ts';
import {
  createTyproofProject,
  formatGroupResult,
  formatSummary,
  summary,
} from './runtime/index.ts';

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
        default: false,
      },
      checkFiles: {
        type: 'string',
        isMultiple: true,
      },
    },
    importMeta: import.meta,
  },
);

const cwd = cli.input.length > 0 ? cli.input[0]! : process.cwd();
const { config: configPath, files: testFiles, project: tsConfigFilePath } = cli.flags;

registerBuiltinAnalyzers();

const project = createTyproofProject({
  tsConfigFilePath: path.join(cwd, 'tsconfig.json'),
  ...(await loadConfig({ cwd, configPath })),
  cwd,
  ...(testFiles && testFiles.length > 0 && { testFiles }),
  ...(tsConfigFilePath && { tsConfigFilePath }),
  ...(cli.flags.check && { check: true }),
  ...(cli.flags.checkFiles &&
    cli.flags.checkFiles.length > 0 && { checkFiles: cli.flags.checkFiles }),
});

const startedAt = new Date();
// Program-wide errors (e.g., in tsconfig.json) are reported for every file, so deduplicate them
const typeCheckMessages = new Set(project.checkFiles.flatMap(project.performTypeCheck));
typeCheckMessages.forEach((message) => console.log(message));
if (typeCheckMessages.size > 0) process.exit(1);
const results = project.testFiles.map(project.checkTestFile);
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
