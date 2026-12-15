import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig({
  plugins:[VitePWA({
    manifest:false,
    registerType:'prompt',
    injectRegister:'auto',
    workbox:{
      globPatterns:['**/*.{html,js,css,svg,webmanifest}'],
      navigateFallback:'/index.html',
      navigateFallbackDenylist:[/^\/api\//],
      cleanupOutdatedCaches:true
    }
  })]
});
