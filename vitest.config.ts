import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/api/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // API 用例会共享同一套本地数据，串行执行避免相互干扰
    fileParallelism: false,
    reporters: ['default'],
  },
});
