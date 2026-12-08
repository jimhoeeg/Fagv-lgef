import { defineConfig } from 'vite';

const ai = process.env.VUCV_AI === '1';

export default defineConfig({
  define: { __AI_ENABLED__: JSON.stringify(ai) },
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: !ai,
    target: 'es2019',
    lib: {
      entry: 'src/main.ts',
      name: 'VucvMatchmaker',
      formats: ['iife'],
      fileName: () => (ai ? 'vucv-matchmaker.ai.js' : 'vucv-matchmaker.js'),
    },
    minify: true,
  },
});
