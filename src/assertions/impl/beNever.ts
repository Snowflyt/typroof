import { bold } from '../../utils/colors.ts';
import type { Analyzer } from '../matcher.ts';
import { match } from '../matcher.ts';

/**
 * [Matcher] Expect a type to be `never`.
 *
 * @example
 * ```typescript
 * expect<'foo'>().to(beNever); // fail
 * expect<'foo'>().not.to(beNever); // pass
 * expect<never>().to(beNever); // pass
 * ```
 */
export const beNever = match<'beNever'>();

export const beNeverAnalyzer: Analyzer = (actual, _expected, { not, typeChecker }) => {
  const actualText = bold(actual.text);
  const expectedType = bold('never');
  const actualType = bold(typeChecker.typeToString(actual.type));

  throw `Expect ${actualText} ${not ? 'not ' : ''}to be ${expectedType}, but got ${actualType}.`;
};
