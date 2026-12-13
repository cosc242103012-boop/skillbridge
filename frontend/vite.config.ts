import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Route pages are split with React.lazy (see src/App.tsx). Libraries that nearly every page needs are grouped into stable,
// separately cacheable chunks so that an app update does not force visitors to download React or the animation library again.
// The function form is used on purpose: it cannot fail the build if a package is renamed or absent.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|@remix-run)\//.test(id)) return 'react-vendor';
          if (/node_modules\/(motion|framer-motion|motion-dom|motion-utils|lenis)\//.test(id)) return 'motion-vendor';
          if (/node_modules\/(recharts|d3-[a-z-]+|victory-vendor|recharts-scale|decimal\.js-light|eventemitter3|lodash|react-smooth|react-transition-group|fast-equals)\//.test(id)) return 'charts-vendor';
          return undefined;
        },
      },
    },
  },
});
