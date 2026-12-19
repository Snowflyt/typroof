import { typroof } from './typroof.ts';

export default typroof;

export * from './assertions/index.ts';
export * from './errors/index.ts';
export * from './runtime/index.ts';

export type { TyproofOptions } from './typroof.ts';

export type { Config } from './config.ts';
export type { Plugin } from './plugin.ts';
