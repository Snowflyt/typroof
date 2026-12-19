import { bold } from '../../utils/colors.ts';
import { match, registerAnalyzer } from '../matcher.ts';

import type { extend } from './extend.ts';

/**
 * [Matcher] Like {@link extend}, but fails if either type is `never` or `any`.
 * @returns
 *
 * @example
 * ```typescript
 * expect<'foo'>().to(strictExtend<'foo'>); // pass
 * expect<'foo'>().not.to(strictExtend<'foo'>); // fail
 * expect<'foo'>().to(strictExtend('foo')); // pass
 * expect<'foo'>().to(strictExtend<string>); // pass
 * expect<'foo'>().to(strictExtend<'bar'>); // fail
 * expect<'foo'>().to(strictExtend<'foo' | 'bar'>); // pass
 * expect<never>().to(strictExtend<'foo'>); // fail
 * expect<'foo'>().to(strictExtend<any>); // fail
 * ```
 */
export const strictExtend = <U>(y?: U) => match<'strictExtend', U>();

export const registerToStrictExtend = () => {
  registerAnalyzer('strictExtend', (actual, expected, { not, typeChecker }) => {
    const actualText = bold(actual.text);
    const expectedType = bold(typeChecker.typeToString(expected));
    const actualType = bold(typeChecker.typeToString(actual.type));

    throw (
      `Expect ${actualText} (${actualType}) ${not ? 'not ' : ''}to ` +
      `strictly extend ${expectedType}, ` +
      `but ${not ? 'it does' : 'it does not'}.`
    );
  });
};
