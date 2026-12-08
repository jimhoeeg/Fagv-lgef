import { defineConfig } from 'vite';

// Udviklingsserver: åbner demo/index.html med kildekoden direkte.
export default defineConfig({
  define: { __AI_ENABLED__: JSON.stringify(process.env.VUCV_AI === '1') },
  server: { open: '/demo/index.html' },
});
