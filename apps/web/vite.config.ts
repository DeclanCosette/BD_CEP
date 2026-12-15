import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_');
  if (mode === 'production' && env.VITE_DEV_LOGIN === 'true') {
    throw new Error('生产构建禁止启用 VITE_DEV_LOGIN（本地开发登录仅允许在开发环境）。');
  }
  return {
    plugins: [vue()],
    resolve: {
      alias: [
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
        { find: '@bd/design-tokens/tokens.css', replacement: fileURLToPath(new URL('../../packages/design-tokens/tokens.css', import.meta.url)) },
        { find: '@bd/shared', replacement: fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)) },
        { find: '@bd/design-tokens', replacement: fileURLToPath(new URL('../../packages/design-tokens/src/tokens.ts', import.meta.url)) },
      ],
    },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
      },
    },
    build: {
      target: 'es2022',
      sourcemap: true,
    },
  };
});
