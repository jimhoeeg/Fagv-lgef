import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __AI_ENABLED__: 'false' },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/personas/**/*.test.ts'],
    environment: 'node',
  },
});
