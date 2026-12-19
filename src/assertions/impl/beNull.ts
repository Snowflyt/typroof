import { bold } from '../../utils/colors.ts';
import type { Analyzer } from '../matcher.ts';
import { match } from '../matcher.ts';

/**
 * [Matcher] Expect a type to be `null`.
 *
 * @example
 * ```typescript
 * expect<'foo'>().to(beNull); // fail
 * expect<'foo'>().not.to(beNull); // pass
 * expect<null>().to(beNull); // pass
 * ```
 */
export const beNull = match<'beNull'>();

export const beNullAnalyzer: Analyzer = (actual, _expected, { not, typeChecker }) => {
  const actualText = bold(actual.text);
  const expectedType = bold('null');
  const actualType = bold(typeChecker.typeToString(actual.type));

  throw `Expect ${actualText} ${not ? 'not ' : ''}to be ${expectedType}, but got ${actualType}.`;
};
