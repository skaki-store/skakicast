<script setup lang="ts">
import { ref } from 'vue';
import { onBeforeRouteUpdate, useRoute } from 'vue-router';
import { api } from '../client';
import { TournamentPage } from '../types';
import BroadcastSummary from './BroadcastSummary.vue';
import NewTournament from './NewTournament.vue';
import Pagination from './Pagination.vue';

const route = useRoute();
const currentPage = ref(Number.parseInt(route.query.page as string) || 1);

const isLoading = ref(true);
const isCreating = ref(false);
const error = ref('');
const broadcasts = ref<TournamentPage>();

async function refresh() {
  isLoading.value = true;
  error.value = '';
  try {
    broadcasts.value = await api.tournaments(currentPage.value);
  } catch (e) {
    broadcasts.value = undefined;
    error.value = (e as Error).message;
  } finally {
    isLoading.value = false;
  }
}

refresh();

onBeforeRouteUpdate(to => {
  currentPage.value = Number.parseInt(to.query.page as string) || 1;
  refresh();
});
</script>

<template>
  <div class="md:flex md:items-center md:justify-between mb-4">
    <h2 class="min-w-0 flex-1 text-2xl font-bold leading-7 text-white sm:text-3xl sm:tracking-tight">My tournaments</h2>
    <div class="mt-4 flex md:ml-4 md:mt-0 space-x-1">
      <button
        type="button"
        @click="refresh"
        class="inline-flex items-center rounded-md bg-white/10 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-white/20"
      >
        Refresh
      </button>
      <button
        v-if="broadcasts?.can_create"
        type="button"
        @click="isCreating = true"
        class="inline-flex items-center rounded-md bg-indigo-500 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
      >
        &plus; New tournament
      </button>
    </div>
  </div>

  <NewTournament v-if="isCreating" @close="isCreating = false" />

  <Pagination :broadcasts="broadcasts" />

  <div v-if="broadcasts?.events.length" class="overflow-y-auto">
    <menu class="divide-y divide-white/5">
      <BroadcastSummary v-for="broadcast in broadcasts.events" :key="broadcast.id" :broadcast="broadcast" />
    </menu>
  </div>

  <div v-else-if="error" role="alert" class="mt-12 text-center">
    <h3 class="text-sm font-semibold text-gray-200">The tournaments could not be loaded</h3>
    <p class="mt-1 text-sm text-gray-300">{{ error }}</p>
  </div>

  <div v-else-if="!isLoading && !isCreating" class="text-center mt-12">
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke-width="1.5"
      stroke="currentColor"
      class="mx-auto h-12 w-12 text-gray-400"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M13.5 16.875h3.375m0 0h3.375m-3.375 0V13.5m0 3.375v3.375M6 10.5h2.25a2.25 2.25 0 002.25-2.25V6a2.25 2.25 0 00-2.25-2.25H6A2.25 2.25 0 003.75 6v2.25A2.25 2.25 0 006 10.5zm0 9.75h2.25A2.25 2.25 0 0010.5 18v-2.25a2.25 2.25 0 00-2.25-2.25H6a2.25 2.25 0 00-2.25 2.25V18A2.25 2.25 0 006 20.25zm9.75-9.75H18a2.25 2.25 0 002.25-2.25V6A2.25 2.25 0 0018 3.75h-2.25A2.25 2.25 0 0013.5 6v2.25a2.25 2.25 0 002.25 2.25z"
      />
    </svg>

    <h3 class="mt-2 text-sm font-semibold text-gray-200">No tournaments</h3>
    <p v-if="broadcasts?.can_create" class="mt-1 text-sm text-gray-300">Get started by creating a new tournament.</p>
  </div>
</template>
