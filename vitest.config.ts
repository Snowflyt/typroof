import path from 'node:path';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      typroof: path.resolve(import.meta.dirname, 'src'),
    },
  },
  test: {
    // Each run of Typroof type checks a project
    testTimeout: 60_000,
  },
});
