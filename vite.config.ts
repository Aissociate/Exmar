import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'docx': path.resolve(__dirname, 'node_modules/docx/dist/index.mjs')
    }
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
    include: ['docx', 'file-saver'],
  },
});
