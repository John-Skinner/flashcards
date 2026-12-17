import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// The React UI lives in client/ and is built into dist/, which index.mjs serves.
// `pnpm dev` runs Vite with hot reload and forwards /api and /auth to the Express
// server, which must be running too (`pnpm start`).
export default defineConfig({
    root: 'client',
    plugins: [react()],
    build: {
        outDir: '../dist',
        emptyOutDir: true,
    },
    server: {
        port: 5173,
        proxy: {
            '/api': 'http://localhost:3000',
            '/auth': 'http://localhost:3000',
        },
    },
});
