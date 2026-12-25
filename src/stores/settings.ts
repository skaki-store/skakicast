import { defineStore } from 'pinia';
import { invoke } from '@tauri-apps/api/core';
import { getName, getVersion } from '@tauri-apps/api/app';
import { platform } from '@tauri-apps/plugin-os';
import { AvailableUpdate } from '../types';

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    version: 'unknown',
    updatesEnabled: false,
    updateAvailable: null as AvailableUpdate | null,
  }),
  actions: {
    /** Only release builds that come with an update address and key can check for updates. */
    async setUpdatesEnabled() {
      this.updatesEnabled = await invoke<boolean>('updates_enabled');
    },
    async setVersion() {
      const appName: string = await getName();
      const appVersion: string = await getVersion();
      const platformName: string = platform();
      const version: string = `${appName}/${appVersion} os:${platformName}`;
      this.version = version;
    },
    setUpdateAvailable(version: string, currentVersion: string) {
      this.updateAvailable = { version, currentVersion };
    },
    clearUpdateAvailable() {
      this.updateAvailable = null;
    },
  },
  persist: true,
});
