import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Without the API address every request would fail in a confusing way, so stop here instead.
  const env = loadEnv(mode, process.cwd());
  if (mode !== 'test' && !env.VITE_API_URL) {
    throw new Error('Missing VITE_API_URL: copy frontend/.env.example to frontend/.env');
  }

  return {
    plugins: [react()],
    // Vitest (npm test)
    test: {
      environment: 'jsdom',
      globals: true, // lets Testing Library clean up the page after each test
      include: ['tests/**/*.test.{js,jsx}'],
      env: { VITE_API_URL: 'http://api.test/api' },
    },
  };
});
