// แอปทำงานในเครื่องทั้งหมด (ไม่มีเซิร์ฟเวอร์) เพื่อขึ้น GitHub Pages ได้
import { readFileSync } from 'node:fs'
import process from 'node:process'
import tailwindcss from '@tailwindcss/vite'

const base = process.env.NUXT_APP_BASE_URL ?? '/'
// ฝังไอคอนแท็บไว้ในหน้าเลย เบราว์เซอร์จะได้ไม่ใช้ไอคอนเก่าที่จำไว้
const favicon = `data:image/png;base64,${readFileSync(new URL('./public/favicon.png', import.meta.url)).toString('base64')}`

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  ssr: false,
  devtools: { enabled: false },
  // ลิงก์หลังบ้านล็อกไว้ ผู้ใช้ใส่แค่รหัสลับ (ทดสอบกับหลังบ้านจำลองได้ด้วย NUXT_PUBLIC_API_URL)
  runtimeConfig: {
    public: { apiUrl: 'https://script.google.com/macros/s/AKfycbxH4fmeXsFx0f9s9s8fdK_Jg_ay5LXyD78b5JA2fA6KinqtQQhr6YD9W0HNUeTn62p61A/exec' },
  },
  css: ['~/assets/main.css'],
  modules: ['shadcn-nuxt'],
  shadcn: { prefix: '', componentDir: '@/components/ui' },
  vite: { plugins: [tailwindcss()] },
  app: {
    baseURL: base,
    head: {
      htmlAttrs: { lang: 'th', class: 'dark' },
      title: 'พุดดิ้ง',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#0f0f11' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'พุดดิ้ง' },
      ],
      script: [
        // ใส่โหมดสว่าง/มืดก่อนวาดหน้า กันจอกะพริบ (มืดเป็นค่าเริ่มต้น)
        { innerHTML: `try{if(localStorage.getItem('stash.theme')==='light')document.documentElement.classList.remove('dark')}catch(e){}` },
      ],
      link: [
        // ไอคอนเปลี่ยนเมื่อไร เพิ่มเลข v เบราว์เซอร์จะได้ไม่ใช้ของเก่าที่จำไว้
        { rel: 'manifest', href: `${base}manifest.webmanifest?v=3` },
        { rel: 'apple-touch-icon', href: `${base}apple-touch-icon.png?v=2` },
        { rel: 'icon', type: 'image/png', href: favicon },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap' },
      ],
    },
  },
})
