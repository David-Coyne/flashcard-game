/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { familyApiDevPlugin } from './vite.familyApi.ts';

export default defineConfig({
  plugins: [react(), familyApiDevPlugin()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'netlify/**/*.test.ts'],
  },
});
