import path from 'node:path';

import * as ts from 'typescript';

import { AnalyzingError } from '../errors/index.ts';
import { dim } from '../utils/colors.ts';

import type { TyproofProject } from './project.ts';
import { findNodes, getAncestors, isInvocationOf } from './ts-utils.ts';

export interface Group {
  description: string;
  children: (Group | Test)[];
}
export interface Test {
  description: string;
  assertions: Assertion[];
}
export interface Assertion {
  statement: ts.CallExpression;
  actualNode: ts.Node;
  matcherNode: ts.Node;
  matcherName: string;
  not: boolean;
  expectedType: ts.Type;
  passedOrValidationResult: boolean | ts.Type;
}

export interface AnalyzeResult {
  project: TyproofProject;
  sourceFile: ts.SourceFile;
  diagnostics: readonly ts.Diagnostic[];
  rootGroup: Group;
}

export const analyzeTestFile = (project: TyproofProject, file: ts.SourceFile): AnalyzeResult => {
  const { typeChecker } = project;
  const expectSymbol = project.getExpectSymbol();
  const describeSymbol = project.getDescribeSymbol();
  const suiteSymbol = project.getSuiteSymbol();
  const testSymbol = project.getTestSymbol();
  const itSymbol = project.getItSymbol();

  const getPrettifiedPathName = (file: ts.SourceFile) => {
    const filePathName = path.relative(process.cwd(), file.fileName).replace(/\\/g, '/');
    const filePath = path.dirname(filePathName);
    let fileName = path.basename(filePathName);
    let exts = '';
    let ext: string;
    while ((ext = path.extname(fileName))) {
      exts = ext + exts;
      fileName = fileName.slice(0, -ext.length);
    }
    return (filePath !== '.' ? dim(filePath + '/') : '') + fileName + dim(exts);
  };

  const result: Group = { description: getPrettifiedPathName(file), children: [] };

  const isDescribeCall = (node: ts.Node) =>
    isInvocationOf(typeChecker, node, [describeSymbol, suiteSymbol]);
  const isDescribeOrTestCall = (node: ts.Node) =>
    isInvocationOf(typeChecker, node, [describeSymbol, suiteSymbol, testSymbol, itSymbol]);

  // `findNodes` visits in source order, so describes and tests stay in the order they are written
  const topLevelDescribeOrTestCalls = findNodes(file, ts.isCallExpression).filter(
    (call) => isDescribeOrTestCall(call) && !getAncestors(call).some(isDescribeCall),
  );

  const extractAssertions = (group: Group, calls: readonly ts.CallExpression[]) => {
    // The describe and test calls directly inside a describe block, not those of nested blocks
    const getChildDescribeOrTestCalls = (describe: ts.CallExpression): ts.CallExpression[] =>
      findNodes(describe, ts.isCallExpression).filter(
        (call) =>
          isDescribeOrTestCall(call) && getAncestors(call).find(isDescribeCall) === describe,
      );

    const getDescribeOrTestCallDescription = (call: ts.CallExpression): string => {
      const arg = call.arguments[0];
      if (!arg) {
        const { character, line } = file.getLineAndCharacterOfPosition(call.getStart(file));
        throw new AnalyzingError(
          `${result.description}:${line + 1}:${character + 1} No description provided for ${call.expression.getText(
            file,
          )} call`,
        );
      }
      if (ts.isStringLiteral(arg)) return arg.text;
      return arg.getText(file).trim().replace(/^['"]/, '').replace(/['"]$/, '');
    };

    for (const call of calls) {
      if (isDescribeCall(call)) {
        const description = getDescribeOrTestCallDescription(call);
        const subGroup: Group = { description, children: [] };
        extractAssertions(subGroup, getChildDescribeOrTestCalls(call));
        group.children.push(subGroup);
        continue;
      }

      const description = getDescribeOrTestCallDescription(call);

      const body = call.arguments[1];
      if (!body || (!ts.isArrowFunction(body) && !ts.isFunctionExpression(body))) continue;

      const expectCalls = findNodes(body, ts.isCallExpression).filter((call) =>
        isInvocationOf(typeChecker, call, expectSymbol),
      );

      const test: Test = { description, assertions: [] };

      for (const call of expectCalls) {
        // Get the actual value (type argument or first argument)
        const actualNode = call.typeArguments?.[0] ?? call.arguments[0];
        if (!actualNode) continue;

        // The property access after `expect(...)`: `.to` or `.not`
        let access = getAncestors(call).find(ts.isPropertyAccessExpression);
        if (!access) continue;

        // In `.not.to(...)`, `.not` is not callable and the access that follows it is `.to`
        let not = false;
        if (
          access.name.text === 'not' &&
          typeChecker.getTypeAtLocation(access).getCallSignatures().length === 0 &&
          ts.isPropertyAccessExpression(access.parent)
        ) {
          access = access.parent;
          not = true;
        }

        const toCallSignatures = typeChecker.getTypeAtLocation(access).getCallSignatures();
        if (toCallSignatures.length === 0) continue;

        const toCall = access.parent;
        if (!ts.isCallExpression(toCall)) continue;

        const matcher = toCall.arguments[0];
        if (!matcher) {
          const { character, line } = file.getLineAndCharacterOfPosition(access.getStart(file));
          throw new AnalyzingError(
            `${result.description}:${line + 1}:${character + 1} No matcher provided for expect statement`,
          );
        }

        // A matcher is a `Match` (`beAny`) or a function returning one (`equal<U>`)
        const matcherType = typeChecker.getTypeAtLocation(matcher);
        const matcherCallSignatures = matcherType.getCallSignatures();
        const match =
          matcherCallSignatures.length > 0 ?
            matcherCallSignatures[0]!.getReturnType()
          : matcherType;

        const typeArgs = typeChecker.getTypeArguments(match as ts.TypeReference);

        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (!typeArgs || typeArgs.length === 0) {
          const { character, line } = file.getLineAndCharacterOfPosition(matcher.getStart(file));
          throw new AnalyzingError(
            `${result.description}:${line + 1}:${character + 1} '${matcher.getText(file)}' is not a valid matcher`,
          );
        }

        // `Match<Tag, T>`: the tag is a string literal type, printed with its quotes
        const matcherName = typeChecker.typeToString(typeArgs[0]!).slice(1, -1);
        const expectedType = typeArgs[1]!;

        // `to` returns 'pass', 'fail', or a `ToAnalyze<T>` that leaves the verdict to the analyzer
        const returnType = typeChecker.getTypeAtLocation(toCall);
        const returnTypeString = typeChecker.typeToString(returnType);

        const passedOrValidationResult =
          returnTypeString === '"pass"' ? true
          : returnTypeString === '"fail"' ? false
          : typeChecker.getTypeArguments(returnType as ts.TypeReference)[0]!;

        test.assertions.push({
          statement: toCall,
          actualNode,
          matcherNode: matcher,
          matcherName,
          not,
          expectedType,
          passedOrValidationResult,
        });
      }

      if (test.assertions.length > 0) group.children.push(test);
    }
  };

  extractAssertions(result, topLevelDescribeOrTestCalls);

  return {
    project,
    sourceFile: file,
    diagnostics: project.diagnostics.filter((d) => d.file === file),
    rootGroup: result,
  };
};
