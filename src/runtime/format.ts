import path from 'node:path';

import { bold, dim, gray, green, red, yellow } from '../utils/colors.ts';

import type { GroupResult, TestResult } from './check.ts';

// Dims the directory and the extensions of a file path, so that the name of the file stands out
const formatFilePathname = (filePathname: string): string => {
  const directory = path.dirname(filePathname);
  let name = path.basename(filePathname);
  let exts = '';
  let ext: string;
  while ((ext = path.extname(name))) {
    exts = ext + exts;
    name = name.slice(0, -ext.length);
  }
  return (directory !== '.' ? dim(directory + '/') : '') + name + dim(exts);
};

const formatTestResult = (test: TestResult, indent: number): string => {
  let result = '';

  const icon = test.assertionResults.some((a) => !a.pass) ? red('×') : green('✓');
  result += ' '.repeat(indent) + `${icon} ${test.description}\n`;

  for (const assertion of test.assertionResults) {
    if (assertion.pass) continue;
    result +=
      ' '.repeat(indent + 2) +
      red('❯') +
      ' ' +
      `${formatFilePathname(assertion.filePathname)}:${gray(assertion.errorLineNumber + ':' + assertion.errorColumnNumber)}` +
      '\n' +
      ' '.repeat(indent + 4) +
      assertion.errorMessage +
      '\n';
  }

  return result.trimEnd();
};

const isTestResult = (result: GroupResult | TestResult): result is TestResult =>
  'assertionResults' in result;

const groupHasFails = (group: GroupResult): boolean => {
  for (const child of group.children)
    if (isTestResult(child)) {
      if (child.assertionResults.some((a) => !a.pass)) return true;
    } else {
      if (groupHasFails(child)) return true;
    }
  return false;
};

const groupTestCount = (group: GroupResult): number =>
  group.children.reduce(
    (count, child) => count + (isTestResult(child) ? 1 : groupTestCount(child)),
    0,
  );

// The number of tests with a failed assertion, to go with `groupTestCount`
const groupFailCount = (group: GroupResult): number => {
  let count = 0;
  for (const child of group.children)
    if (isTestResult(child)) {
      if (child.assertionResults.some((a) => !a.pass)) count++;
    } else {
      count += groupFailCount(child);
    }
  return count;
};

const formatGroup = (group: GroupResult, description: string, indent: number): string => {
  let result = '';

  const icon = groupHasFails(group) ? yellow('❯') : green('✓');
  const tests = groupTestCount(group);
  result += ' '.repeat(indent) + `${icon} ${description} ${dim('(' + tests + ')')}\n`;

  for (const child of group.children)
    if (isTestResult(child)) result += formatTestResult(child, indent + 2) + '\n';
    else result += formatGroup(child, child.description, indent + 2) + '\n';

  return result.trimEnd();
};

/**
 * Format the results of a test file.
 * @param group The results of a test file, i.e. the `rootGroupResult` of a `CheckResult`.
 * @param indent The indentation level. Defaults to `0`.
 * @returns
 */
export function formatGroupResult(group: GroupResult, indent = 0): string {
  return formatGroup(group, formatFilePathname(group.description), indent);
}

/**
 * Get a summary of the test results.
 * @param groups The groups of test results.
 * @returns
 */
export function summary(groups: readonly GroupResult[]) {
  let testFileFailed = 0;
  let testCount = 0;
  let testFailed = 0;

  for (const group of groups) {
    if (groupHasFails(group)) testFileFailed++;
    testCount += groupTestCount(group);
    testFailed += groupFailCount(group);
  }

  return { testFileCount: groups.length, testFileFailed, testCount, testFailed };
}

/**
 * Format a summary of the test results.
 * @param options Options for formatting the summary.
 * @returns
 */
export function formatSummary(options: {
  groups: readonly GroupResult[];
  startedAt?: Date;
  finishedAt?: Date;
}): string {
  const { finishedAt, groups, startedAt } = options;

  let result = '';

  const { testCount, testFailed, testFileFailed } = summary(groups);

  result +=
    dim(' Test Files  ') +
    (testFileFailed > 0 ?
      bold(red(testFileFailed + ' failed')) +
      (groups.length - testFileFailed > 0 ? ' ' + gray('|') + ' ' : '')
    : '') +
    (groups.length - testFileFailed > 0 ?
      bold(green(groups.length - testFileFailed + ' passed'))
    : '') +
    ' ' +
    gray(`(${groups.length})`) +
    '\n';
  result +=
    dim('      Tests  ') +
    (testFailed > 0 ?
      bold(red(testFailed + ' failed')) + (testCount - testFailed > 0 ? ' ' + gray('|') + ' ' : '')
    : '') +
    (testCount - testFailed > 0 ? bold(green(testCount - testFailed + ' passed')) : '') +
    ' ' +
    gray(`(${testCount})`) +
    '\n';
  // `toTimeString()` starts with the local time as HH:MM:SS
  if (startedAt) result += dim('   Start at  ') + startedAt.toTimeString().slice(0, 8) + '\n';
  if (startedAt && finishedAt)
    result += dim('   Duration  ') + (finishedAt.getTime() - startedAt.getTime()) + 'ms';

  return result;
}
