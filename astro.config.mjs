// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// 动效实验室 MotionFX Lab — https://fx.aiunlockhub.com
export default defineConfig({
  site: 'https://fx.aiunlockhub.com',
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
    build: {
      // 每特效独立 chunk 由动态 import 天然拆分；调高警告线避免 three 误报
      chunkSizeWarningLimit: 900,
    },
  },
});
