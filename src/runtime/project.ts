import path from 'node:path';

import { globSync } from 'tinyglobby';
import * as ts from 'typescript';

import { builtinAnalyzers, getExpectSymbol } from '../assertions/assert.ts';
import type { Analyzer } from '../assertions/matcher.ts';
import { TyproofError } from '../errors/index.ts';
import type { Plugin } from '../plugin.ts';
import { withColors } from '../utils/color-context.ts';
import { blue, cyan, gray, green, red, yellow } from '../utils/colors.ts';

import { analyzeTestFile } from './analyze.ts';
import type { CheckResult } from './check.ts';
import { checkAnalyzeResult } from './check.ts';
import { getTestSymbols } from './test.ts';

/**
 * A Typroof project.
 */
export interface TyproofProject {
  // Core TypeScript components
  readonly program: ts.Program;
  readonly typeChecker: ts.TypeChecker;
  readonly testFiles: readonly ts.SourceFile[];
  readonly checkFiles: readonly ts.SourceFile[];
  readonly diagnostics: readonly ts.Diagnostic[];

  // Symbol getters
  readonly getExpectSymbol: () => ts.Symbol;
  readonly getDescribeSymbol: () => ts.Symbol;
  readonly getSuiteSymbol: () => ts.Symbol;
  readonly getTestSymbol: () => ts.Symbol;
  readonly getItSymbol: () => ts.Symbol;

  // Analyzers of the built-in matchers and of the plugins, by matcher name
  readonly analyzers: ReadonlyMap<string, Analyzer>;

  // Testing functionality
  readonly performTypeCheck: (file: ts.SourceFile) => readonly string[];
  readonly checkTestFile: (file: ts.SourceFile) => CheckResult;
}

/**
 * Options for creating a Typroof project.
 */
export interface TyproofProjectOptions {
  /**
   * The directory that `tsConfigFilePath` and the `testFiles` and `checkFiles` globs are resolved
   * against.
   * @default process.cwd()
   */
  cwd?: string;
  /**
   * The path to the `tsconfig.json` file.
   * @default path.join(cwd, 'tsconfig.json')
   */
  tsConfigFilePath?: string;
  /* eslint-disable no-irregular-whitespace */
  /**
   * File glob or globs to add to the project.
   * @default ['**​/*.proof.{ts,tsx}', 'proof/**​/*.{ts,tsx}']
   */
  /* eslint-enable no-irregular-whitespace */
  testFiles?: string | readonly string[];
  /**
   * Whether to perform a type check on the test files before running tests.
   * @default false
   */
  check?: boolean;
  /* eslint-disable no-irregular-whitespace */
  /**
   * File glob or globs to check for type errors.
   * @default ['**​/*.proof.{ts,tsx}', 'proof/**​/*.{ts,tsx}']
   */
  /* eslint-enable no-irregular-whitespace */
  checkFiles?: string | readonly string[];
  /**
   * Additional compiler options to override those in tsconfig.json.
   */
  compilerOptions?: ts.CompilerOptions;
  /**
   * Plugins that add matchers.
   */
  plugins?: readonly Plugin[];
  /**
   * Whether to include ANSI color codes in check results and type check messages.
   * @default false
   */
  colors?: boolean;
}

/**
 * Create a Typroof project for running type tests.
 * @param options Options for creating a Typroof project.
 * @returns A Typroof project.
 *
 * @example
 * ```typescript
 * import { createTyproofProject, formatGroupResult, formatSummary } from 'typroof';
 *
 * const project = createTyproofProject();
 *
 * const startedAt = new Date();
 * const checkResults = project.testFiles.map(project.checkTestFile);
 * const finishedAt = new Date();
 *
 * for (const checkResult of checkResults) {
 *   console.log(formatGroupResult(checkResult.rootGroupResult));
 *   console.log();
 * }
 * console.log(
 *   formatSummary({ groups: checkResults.map((r) => r.rootGroupResult), startedAt, finishedAt }),
 * );
 * ```
 */
export function createTyproofProject(options: TyproofProjectOptions = {}): TyproofProject {
  const {
    check = false,
    checkFiles: checkFilesGlob,
    colors = false,
    compilerOptions = {},
    cwd = process.cwd(),
    plugins = [],
    testFiles: testFileGlobs = ['**/*.proof.{ts,tsx}', 'proof/**/*.{ts,tsx}'],
  } = options;
  const tsConfigFilePath = path.resolve(cwd, options.tsConfigFilePath ?? 'tsconfig.json');

  // Collect the analyzers. A matcher has one analyzer, so no two plugins may define the same one.
  const analyzers = new Map<string, Analyzer>(Object.entries(builtinAnalyzers));
  const pluginNames = new Map<string, string>();
  for (const plugin of plugins)
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (plugin.analyzers)
      for (const [tag, analyzer] of Object.entries(plugin.analyzers)) {
        if (analyzers.has(tag))
          throw new TyproofError(
            pluginNames.has(tag) ?
              `Plugins '${pluginNames.get(tag)}' and '${plugin.name}' both define the matcher '${tag}'`
            : `Plugin '${plugin.name}' defines the matcher '${tag}', which is built in`,
          );
        analyzers.set(tag, analyzer);
        pluginNames.set(tag, plugin.name);
      }

  // Parse tsconfig.json
  const configFile = ts.readConfigFile(tsConfigFilePath, (fileName) => ts.sys.readFile(fileName));
  if (configFile.error)
    throw new TyproofError(
      `Cannot read "${tsConfigFilePath}": ` +
        ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'),
    );

  const parsedConfig = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    path.dirname(tsConfigFilePath),
    compilerOptions,
  );

  // Find test files
  const testFilePaths = globSync(testFileGlobs, { cwd, absolute: true, ignore: 'node_modules/**' });
  const checkFilePaths =
    !check ? []
    : checkFilesGlob && checkFilesGlob.length > 0 ?
      globSync(checkFilesGlob, { cwd, absolute: true, ignore: 'node_modules/**' })
    : testFilePaths;

  // Create program
  // Declaration files listed in tsconfig.json (e.g., `global.d.ts`) may declare globals used by
  // the test files without being imported, so they are added as root files like `tsc` does
  const declarationFilePaths = parsedConfig.fileNames.filter((fileName) =>
    /\.d\.[cm]?ts$/.test(fileName),
  );
  const program = ts.createProgram({
    rootNames: Array.from(new Set(declarationFilePaths.concat(testFilePaths, checkFilePaths))),
    options: parsedConfig.options,
    // TS18003: No inputs were found in config file (test files are not taken from `include`)
    configFileParsingDiagnostics: parsedConfig.errors.filter((error) => error.code !== 18003),
  });

  // A matched file that TypeScript does not load (e.g., a `.js` file without `allowJs`) is left out.
  // TypeScript names a file as it was first imported (e.g., `B.ts` for `b.ts` on Windows), so let
  // TypeScript find the matched paths instead of comparing names.
  const loadedFiles = (paths: readonly string[]) => {
    const files = new Set(paths.map((fileName) => program.getSourceFile(fileName)));
    return program.getSourceFiles().filter((file) => files.has(file));
  };

  const testFiles = loadedFiles(testFilePaths);
  if (testFiles.length === 0)
    throw new TyproofError(
      `No test files that TypeScript can load match ${JSON.stringify(testFileGlobs)} in "${cwd}"`,
    );
  // Without `checkFiles`, the test files loaded above are checked, so this only fails with it
  const checkFiles = loadedFiles(checkFilePaths);
  if (check && checkFiles.length === 0)
    throw new TyproofError(
      `No files to check that TypeScript can load match ${JSON.stringify(checkFilesGlob)} in "${cwd}"`,
    );

  const typeChecker = program.getTypeChecker();
  const diagnostics = ts.getPreEmitDiagnostics(program);

  // Get symbols
  const expectSymbol = getExpectSymbol({ program, typeChecker });
  const {
    describe: describeSymbol,
    it: itSymbol,
    suite: suiteSymbol,
    test: testSymbol,
  } = getTestSymbols({ program, typeChecker });

  const project: TyproofProject = {
    program,
    typeChecker,
    testFiles,
    checkFiles,
    diagnostics,

    getExpectSymbol: () => expectSymbol,
    getDescribeSymbol: () => describeSymbol,
    getSuiteSymbol: () => suiteSymbol,
    getTestSymbol: () => testSymbol,
    getItSymbol: () => itSymbol,

    analyzers,

    performTypeCheck: (file) =>
      withColors(colors, () => {
        const messages: string[] = [];
        for (const diagnostic of ts.getPreEmitDiagnostics(program, file)) {
          // For compatibility with composite projects
          if (diagnostic.code === 6307) continue; // Ignore TS6307: File is not listed in the project

          if (diagnostic.file) {
            const { character, line } = ts.getLineAndCharacterOfPosition(
              diagnostic.file,
              diagnostic.start!,
            );
            const message =
              `${cyan(diagnostic.file.fileName)}:${yellow(String(line + 1))}:${yellow(String(character + 1))} - ` +
              `${
                diagnostic.category === ts.DiagnosticCategory.Error ? red('error')
                : diagnostic.category === ts.DiagnosticCategory.Warning ? yellow('warning')
                : diagnostic.category === ts.DiagnosticCategory.Suggestion ? blue('suggestion')
                : green('message')
              } ` +
              `${gray('TS' + diagnostic.code)}: ` +
              ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
            messages.push(message);
          } else {
            messages.push(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
          }
        }
        return messages;
      }),
    checkTestFile: (file) =>
      withColors(colors, () => checkAnalyzeResult(analyzeTestFile(project, file))),
  };

  return project;
}
