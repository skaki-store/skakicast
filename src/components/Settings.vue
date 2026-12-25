<script setup lang="ts">
import { useSettingsStore } from '../stores/settings';
import { useUserStore } from '../stores/user';
import { useLogStore } from '../stores/logs';
import { invoke } from '@tauri-apps/api/core';
import { openUrl } from '@tauri-apps/plugin-opener';
import { RouteNames, router } from '../router';
import { SOURCE_URL, UPSTREAM_URL } from '../config';

const settings = useSettingsStore();
const user = useUserStore();
const logs = useLogStore();

async function clearAllData() {
  await user.disconnect();
  localStorage.clear();
  location.reload();
}

async function disconnect() {
  await user.disconnect();
  logs.clear();
  router.push({ name: RouteNames.Home });
}

async function openDevTools() {
  await invoke('open_dev_tools');
}
</script>

<template>
  <h2 class="text-gray-400 text-2xl font-bold leading-7 sm:truncate sm:text-3xl sm:tracking-tight">Settings</h2>

  <div v-if="user.site" class="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 px-4 py-8 sm:px-6 md:grid-cols-3 lg:px-8">
    <h2 class="text-gray-400 text-base font-semibold leading-7">Connection</h2>

    <div class="md:col-span-2">
      <p class="mb-2 text-sm leading-6 text-gray-400">
        {{ user.isConnected() ? 'Connected to' : 'Not connected to' }}
        <a href="#" class="font-bold underline" @click.prevent="openUrl(user.site.url)">{{ user.site.name }}</a>
        <template v-if="user.user">
          as <strong>{{ user.user.name }}</strong></template
        >
      </p>
      <button
        type="button"
        @click="disconnect"
        class="rounded-md bg-indigo-500 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-400"
      >
        Disconnect
      </button>
      <p class="mt-2 text-sm leading-6 text-gray-400">Stops all uploads. You can then connect to another site.</p>
    </div>
  </div>

  <div class="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 px-4 py-8 sm:px-6 md:grid-cols-3 lg:px-8">
    <h2 class="text-gray-400 text-base font-semibold leading-7">About</h2>

    <div class="md:col-span-2">
      <p class="mb-2 text-sm leading-6 text-gray-400">You are using {{ settings.version }}</p>
      <p class="mb-2 text-sm leading-6 text-gray-400">
        SkakiCast is a modified version of
        <a href="#" class="underline" @click.prevent="openUrl(UPSTREAM_URL)">Lichess Broadcaster</a>, made by the
        Lichess contributors. It is not affiliated with or endorsed by Lichess.
      </p>
      <p class="mb-2 text-sm leading-6 text-gray-400">
        It is free software under the
        <a href="#" class="underline" @click.prevent="openUrl('https://www.gnu.org/licenses/agpl-3.0.html')"
          >GNU Affero General Public License, version 3</a
        >, without any warranty.
        <a v-if="SOURCE_URL" href="#" class="underline" @click.prevent="openUrl(SOURCE_URL)">Get the source code</a>
      </p>
      <p class="mb-2 text-sm leading-6 text-gray-400">
        Click here to <a href="#" class="underline" @click.prevent="openDevTools()">open dev tools</a> to check for
        console errors.
      </p>
      <div class="mt-8">
        <button
          type="button"
          @click="clearAllData"
          class="rounded-md bg-gray-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-gray-500"
        >
          Reset All Settings
        </button>
        <p class="mt-2 text-sm leading-6 text-gray-400">
          Clear all local data and reset app settings to their defaults. This will disconnect you.
        </p>
      </div>
    </div>
  </div>
</template>
