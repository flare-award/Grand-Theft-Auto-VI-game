import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { host: '0.0.0.0', allowedHosts: true, proxy: { '/coop-ws': { target: 'http://127.0.0.1:3030', ws: true } } } });
