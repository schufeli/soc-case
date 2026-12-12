import { createApp } from 'vue'
import App from '@/App.vue'
import { createPinia } from 'pinia' 
import router from '@/router'
import ui from '@nuxt/ui/vue-plugin'
import '@/style.css'

createApp(App)
    .use(createPinia)
    .use(router)
    .use(ui)
    .mount('#app')
