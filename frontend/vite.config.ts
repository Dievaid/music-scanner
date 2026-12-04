import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // URL prefix the app is served under, e.g. "/audio/" behind a reverse proxy. Default "/".
  base: process.env.BASE_PATH || '/',
});
