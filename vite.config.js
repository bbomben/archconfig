import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths so the built site in dist/ works from any folder or sub-path.
  base: './',
  server: { port: 5173, open: true },
  build: {
    target: 'es2020',
    // three.js plus the four embedded HDRI lighting files make one large chunk; that is expected.
    chunkSizeWarningLimit: 3000
  }
});
