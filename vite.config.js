import { readFileSync } from 'fs';
import { resolve } from 'path';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        rocket: resolve(__dirname, 'rocket.html'),
        rocketV2: resolve(__dirname, 'rocket-v2.html'),
        crackers: resolve(__dirname, 'crackers.html'),
        chakra: resolve(__dirname, 'chakra.html'),
        sparkler: resolve(__dirname, 'sparkler.html'),
        fountain: resolve(__dirname, 'fountain.html'),
        bigCracker: resolve(__dirname, 'big-cracker.html'),
        show: resolve(__dirname, 'show.html'),
        about: resolve(__dirname, 'about.html'),
        notFound: resolve(__dirname, '404.html'),
      },
    },
  },
});
