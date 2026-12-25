import { createPinia } from 'pinia';
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate';
import { createApp } from 'vue';
import { router } from './router';
import Vue3Toastify, { type ToastContainerOptions } from 'vue3-toastify';
import 'vue3-toastify/dist/index.css';

import App from './App.vue';
import './styles.css';
import { checkForUpdates } from './updater';
import { listenForDeepLinks } from './deep-links';
import { useSettingsStore } from './stores/settings';
import { useUserStore } from './stores/user';

const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);

const app = createApp(App);

app.use(pinia);

const settings = useSettingsStore();
await settings.setVersion();
await useUserStore().restore();

app.use(router);
app.use(Vue3Toastify, {
  autoClose: 3000,
  theme: 'dark',
  position: 'top-right',
} as ToastContainerOptions);

app.mount('#app');

await listenForDeepLinks();

await settings.setUpdatesEnabled();
checkForUpdates().catch(error => console.error('Update check failed:', error));
