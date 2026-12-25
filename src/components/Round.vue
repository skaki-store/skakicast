<script setup lang="ts">
import { ref } from 'vue';
import { onBeforeRouteUpdate, useRoute } from 'vue-router';
import { toast } from 'vue3-toastify';
import { RouteNames } from '../router';
import { RoundStatus, RoundWithTournament } from '../types';
import FolderWatcher from './FolderWatcher.vue';
import RoundTimes from './RoundTimes.vue';
import { openUrl } from '@tauri-apps/plugin-opener';
import { useFavoritesStore } from '../stores/favorites';
import { useStatusStore } from '../stores/status';
import { api } from '../client';
import { BookmarkIcon as BookmarkIconOutline, ChevronLeftIcon } from '@heroicons/vue/24/outline';
import { BookmarkIcon as BookmarkIconSolid } from '@heroicons/vue/16/solid';

const route = useRoute();
const favorites = useFavoritesStore();
const status = useStatusStore();
const round = ref<RoundWithTournament | null>(null);
const error = ref('');

async function getRound(id: number) {
  error.value = '';
  try {
    round.value = await api.round(id);
  } catch (e) {
    round.value = null;
    error.value = (e as Error).message;
  }
}

async function setStatus(newStatus: RoundStatus) {
  if (!round.value) return;
  try {
    Object.assign(round.value, await api.setRoundStatus(round.value.id, newStatus));
  } catch (e) {
    toast.error((e as Error).message);
  }
}

getRound(Number(route.params.id));

onBeforeRouteUpdate(to => {
  getRound(Number(to.params.id));
});
</script>

<template>
  <template v-if="round">
    <nav class="mb-4">
      <router-link
        :to="{
          name: RouteNames.Tournament,
          params: {
            id: round.event.id,
          },
        }"
        class="inline-flex items-center text-sm text-gray-400 hover:text-gray-200 transition-colors"
      >
        <ChevronLeftIcon class="h-4 w-4 mr-1" />
        {{ round.event.name }}
      </router-link>
    </nav>

    <div class="md:flex md:items-center md:justify-between mb-4">
      <div class="min-w-0 flex-1">
        <h2 class="text-2xl font-bold leading-7 text-white sm:truncate sm:text-3xl sm:tracking-tight">
          {{ round.name }}
        </h2>
        <p class="text-gray-200 text-xl truncate">{{ round.event.description }}</p>
        <RoundTimes :round="round" />
      </div>
      <div class="mt-4 flex md:ml-4 md:mt-0 space-x-1">
        <button
          type="button"
          @click="favorites.togglePin(round.event.id, round.event.name)"
          class="inline-flex items-center gap-x-1.5 rounded-md px-3 py-2 text-sm font-semibold text-white shadow-xs transition-colors"
          :class="
            favorites.isBroadcastPinned(round.event.id)
              ? 'bg-yellow-600 hover:bg-yellow-500'
              : 'bg-white/10 hover:bg-white/20'
          "
          :title="favorites.isBroadcastPinned(round.event.id) ? 'Unpin tournament' : 'Pin tournament'"
        >
          <BookmarkIconSolid v-if="favorites.isBroadcastPinned(round.event.id)" class="h-4 w-4" />
          <BookmarkIconOutline v-else class="h-4 w-4" />
          {{ favorites.isBroadcastPinned(round.event.id) ? 'Unpin' : 'Pin' }}
        </button>

        <button
          type="button"
          @click="getRound(round.id)"
          class="inline-flex items-center rounded-md bg-white/10 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-white/20"
        >
          Refresh
        </button>

        <button
          type="button"
          @click="openUrl(round.event.url)"
          class="inline-flex items-center rounded-md bg-white/10 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-white/20"
        >
          View on site
        </button>
        <button
          v-if="round.status !== 'new' || status.hasRound(round.id)"
          type="button"
          @click="setStatus(round.status === 'finished' ? 'live' : 'finished')"
          class="inline-flex items-center rounded-md bg-white/10 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-white/20"
        >
          {{ round.status === 'finished' ? 'Mark as live' : 'Mark as finished' }}
        </button>
      </div>
    </div>

    <FolderWatcher :key="round.id" :round="round" />
  </template>

  <div v-else-if="error" role="alert" class="mt-12 text-center">
    <h3 class="text-sm font-semibold text-gray-200">The round could not be loaded</h3>
    <p class="mt-1 text-sm text-gray-300">{{ error }}</p>
  </div>
</template>
