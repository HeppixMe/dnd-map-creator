import { defineConfig } from 'vite';

// Relative asset paths: the built site works from any folder or URL (Raspberry Pi, GitHub Pages sub-path, file share).
export default defineConfig({ base: './' });
