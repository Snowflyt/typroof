import type { Plugin } from './plugin.ts';
import type { TyproofProjectOptions } from './runtime/index.ts';

/**
 * The typroof config.
 */
export interface Config extends Omit<TyproofProjectOptions, 'cwd'> {
  readonly plugins?: readonly Plugin[];
}

/**
 * Define a typroof config.
 * @param config The typroof config.
 * @returns The typroof config.
 */
export const defineConfig = (config: Config) => config;
