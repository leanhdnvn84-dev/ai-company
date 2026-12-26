import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig({
  build:{rollupOptions:{input:{main:'index.html',lookbook:'lookbook.html'}}},
  plugins:[VitePWA({
    manifest:false,
    registerType:'autoUpdate',
    injectRegister:false,
    workbox:{
      // index.html is NOT precached: every reload asks the network first, so a new deploy shows at once.
      globPatterns:['**/*.{js,css,svg,webmanifest}'],
      navigateFallback:null,
      runtimeCaching:[{urlPattern:({request})=>request.mode==='navigate',handler:'NetworkFirst',options:{cacheName:'pages',networkTimeoutSeconds:4,expiration:{maxEntries:4}}}],
      cleanupOutdatedCaches:true,
      skipWaiting:true,
      clientsClaim:true
    }
  })]
});
