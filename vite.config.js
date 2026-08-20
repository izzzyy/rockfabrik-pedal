import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/rockfabrik-pedal/',

  plugins: [
    VitePWA({
      registerType: 'autoUpdate',

      manifest: {
        name: 'Rockfabrik Tone Pedal',
        short_name: 'Rockfabrik',
        description: 'NAM / CAB pedal controller',
        theme_color: '#0b0b0d',
        background_color: '#0b0b0d',
        display: 'standalone',
        start_url: '/rockfabrik-pedal/',
        scope: '/rockfabrik-pedal/',

        icons: [
          {
            src: '/rockfabrik-pedal/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
})