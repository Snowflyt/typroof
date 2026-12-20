import * as ts from 'typescript';

import { bold } from '../../utils/colors.ts';
import type { Analyzer } from '../matcher.ts';
import { match } from '../matcher.ts';

/**
 * [Matcher] Expect a pre emitted diagnostic between the start and end of the given type.
 *
 * @example
 * ```typescript
 * type IdNumber<N extends number> = N;
 * expect<IdNumber<'foo'>>().to(error); // pass
 * //              ~~~~~
 * //  Type '"foo"' is not assignable to type 'number'.
 * expect<IdNumber<42>>().to(error); // fail
 * expect<IdNumber<42>>().not.to(error); // pass
 * ```
 */
export const error = match<'error'>();

export const errorAnalyzer: Analyzer = (
  actual,
  _expected,
  { diagnostics, not, sourceFile, statement },
) => {
  // Check if a diagnostic error exists for this node
  const diagnostic = diagnostics.find((diagnostic) => {
    const start = diagnostic.start;
    if (start === undefined) return false;

    const length = diagnostic.length;
    if (length === undefined) return false;

    const end = start + length;
    const nodeStart = actual.node.getStart(sourceFile);
    const nodeEnd = actual.node.getEnd();

    return start >= nodeStart && end <= nodeEnd;
  });

  // A `@ts-expect-error` comment that TypeScript does not report as unused suppressed an error
  const isUsedDirective = ({ end, kind, pos }: ts.CommentRange) => {
    // TypeScript reads the directive from the last line of the comment and reports an unused one
    // (TS2578) at the start of that line
    const lastLine = sourceFile.text
      .slice(pos, end)
      .split(/[\n\r\u2028\u2029]/)
      .pop()!;
    const directive =
      kind === ts.SyntaxKind.SingleLineCommentTrivia ?
        /^\/\/\/?\s*@ts-expect-error/
      : /^[*/]*\s*@ts-expect-error/;
    return (
      directive.test(lastLine.trimStart()) &&
      !diagnostics.some((d) => d.start === end - lastLine.length && d.code === 2578)
    );
  };

  // Look for such comments before each token of the statement. Comments exist only between tokens,
  // so text inside a string, a regular expression or JSX that looks like a comment is not one.
  const hasUsedDirective = (node: ts.Node): boolean => {
    if (ts.isJSDoc(node) || ts.isJsxText(node)) return false;
    if (node.kind > ts.SyntaxKind.LastToken)
      return node.getChildren(sourceFile).some(hasUsedDirective);

    const pos = node.getFullStart();
    // Comments on the line where the trivia starts are trailing ones, the rest are leading ones
    return [
      ...(ts.getTrailingCommentRanges(sourceFile.text, pos) ?? []),
      ...(ts.getLeadingCommentRanges(sourceFile.text, pos) ?? []),
    ].some(isUsedDirective);
  };

  const triggeredError = !!diagnostic || hasUsedDirective(statement);

  if (triggeredError === not) {
    const actualText = bold(actual.text);
    throw (
      `Expect ${actualText} ${not ? 'not ' : ''}to trigger error, ` +
      `but ${not ? 'did' : 'did not'}.`
    );
  }
};
