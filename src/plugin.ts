import type { ValidatorRegistry } from './assertions/assert.ts';
import type { Analyzer, Match } from './assertions/matcher.ts';

export interface Plugin {
  name: string;
  analyzers: { readonly [P in keyof ValidatorRegistry]?: Analyzer };
}

/**
 * Used to create a matcher.
 * @returns
 *
 * @example
 * ```typescript
 * export const beFoo = match<'beFoo'>();
 * export const equal = <U>(y?: U) => match<'equal', U>();
 * ```
 */
// It is also defined in `./assertions/matcher.ts` to avoid circular dependency.
export const match = <Tag extends keyof ValidatorRegistry, T = never>() => ({}) as Match<Tag, T>;

export type { ValidatorRegistry } from './assertions/assert.ts';
export type { Analyzer, AnalyzerMeta, Match, ToAnalyze } from './assertions/matcher.ts';

export type {
  Stringify,
  StringifyOptions,
  StringifyOptionsDefault,
  StringifySerializerRegistry,
} from './tools/index.ts';
export type * from './tools/HKT.ts';
