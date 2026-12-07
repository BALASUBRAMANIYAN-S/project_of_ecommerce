import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// During development the API runs separately; /api requests are passed to it.
// Set VITE_API_PROXY in FE/.env.local to use another address (default http://localhost:3000).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: Number(env.VITE_PORT) || 5173,
      proxy: {
        '/api': env.VITE_API_PROXY || 'http://localhost:3000',
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: { react: ['react', 'react-dom', 'react-router-dom'] },
        },
      },
    },
  };
});
