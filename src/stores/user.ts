import { invoke } from '@tauri-apps/api/core';
import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api, ApiError } from '../client';
import { isSameSite } from '../site';
import type { Site, SiteUser } from '../types';
import { useFavoritesStore } from './favorites';
import { useLogStore } from './logs';
import { useStatusStore } from './status';

/**
 * The connected site and account. The token lives in the system's credential store and in memory,
 * never in localStorage.
 */
export const useUserStore = defineStore(
  'user',
  () => {
    const site = ref<Site | null>(null);
    const user = ref<SiteUser | null>(null);
    const token = ref<string | null>(null);

    function isConnected(): boolean {
      return token.value !== null;
    }

    /** At app start: fetch the token, then check in the background that the site still accepts it. */
    async function restore() {
      if (!site.value) return;
      try {
        token.value = await invoke<string | null>('load_token', { site: site.value.base });
      } catch (error) {
        useLogStore().error(`The saved connection could not be read: ${error}`);
      }
      if (token.value) void refresh();
    }

    async function refresh() {
      try {
        user.value = await api.me();
      } catch (error) {
        // Offline is fine: uploads retry on their own. A refused token is handled by the client.
        if (error instanceof ApiError && error.status !== 0 && error.status !== 401) {
          useLogStore().error(error.message);
        }
      }
    }

    async function connect(newSite: Site, newUser: SiteUser, newToken: string) {
      if (site.value && !isSameSite(site.value.url, newSite.url)) {
        forgetSite();
      }
      site.value = newSite;
      user.value = newUser;
      token.value = newToken;
      try {
        await invoke('save_token', { site: newSite.base, token: newToken });
      } catch (error) {
        useLogStore().error(`Connected, but only until the app closes. The connection could not be saved: ${error}`);
      }
    }

    /**
     * The site refused the token. The site stays remembered and watched folders stay open, so
     * uploads continue after connecting again.
     */
    async function connectionLost(refused: string) {
      if (token.value !== refused) return; // an old request; the user has connected again since
      token.value = null;
      useLogStore().error(`The connection to ${site.value?.name ?? 'the site'} has ended. Connect again to continue.`);
      await deleteSavedToken();
    }

    async function disconnect() {
      useStatusStore().stopAll();
      if (token.value) {
        await api.deleteToken().catch(() => undefined); // may be offline; the user can also revoke it on the site
      }
      token.value = null;
      await deleteSavedToken();
      forgetSite();
    }

    async function deleteSavedToken() {
      if (!site.value) return;
      await invoke('delete_token', { site: site.value.base }).catch(error => console.error(error));
    }

    /** Round numbers mean something else on another site, so nothing may carry over. */
    function forgetSite() {
      useStatusStore().stopAll();
      useFavoritesStore().clear();
      site.value = null;
      user.value = null;
    }

    return { site, user, token, isConnected, restore, refresh, connect, connectionLost, disconnect };
  },
  {
    persist: { pick: ['site', 'user'] },
  },
);
