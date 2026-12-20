import type { TyproofProjectOptions } from './runtime/index.ts';

/**
 * The typroof config.
 */
export interface Config extends Omit<TyproofProjectOptions, 'colors' | 'cwd'> {}

/**
 * Define a typroof config.
 * @param config The typroof config.
 * @returns The typroof config.
 */
export const defineConfig = (config: Config) => config;
