import type { ValidatorRegistry } from './assertions/assert.ts';
import type { Analyzer } from './assertions/matcher.ts';

export interface Plugin {
  name: string;
  analyzers: { readonly [P in keyof ValidatorRegistry]?: Analyzer };
}

export { match } from './assertions/matcher.ts';
export * from './utils/colors.ts';
export * as colors from './utils/colors.ts';

export type { ValidatorRegistry } from './assertions/assert.ts';
export type { Analyzer, AnalyzerMeta, Match, ToAnalyze } from './assertions/matcher.ts';

export type {
  Stringify,
  StringifyOptions,
  StringifyOptionsDefault,
  StringifySerializerRegistry,
} from './tools/index.ts';
export type * from './tools/HKT.ts';
