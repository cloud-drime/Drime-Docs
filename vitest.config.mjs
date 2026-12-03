import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

const shared = {
  root,
  resolve: {
    alias: {'@drime-docs/icons': fileURLToPath(new URL('./icons/src/index.ts', import.meta.url))},
    dedupe: ['react', 'react-dom'],
  },
};

export default defineConfig({
  root,
  test: {
    projects: [
      {
        ...shared,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['editor/test/**/*.test.{ts,tsx}', 'engine-host/test/**/*.test.js'],
          exclude: ['**/*.dom.test.*', '**/node_modules/**'],
        },
      },
      {
        ...shared,
        test: {
          name: 'dom',
          environment: 'happy-dom',
          include: ['editor/test/**/*.dom.test.{ts,tsx}'],
        },
      },
    ],
  },
});
