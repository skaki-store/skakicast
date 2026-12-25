<script setup lang="ts">
import { computed } from 'vue';
import { TournamentPage } from '../types';

const props = defineProps<{
  broadcasts?: TournamentPage;
}>();

/** set by the plugin */
const PER_PAGE = 20;

const previousPage = computed(() => (props.broadcasts && props.broadcasts.page > 1 ? props.broadcasts.page - 1 : null));
const nextPage = computed(() =>
  props.broadcasts && props.broadcasts.page < props.broadcasts.pages ? props.broadcasts.page + 1 : null,
);

const rangeMin = computed<number>(() => {
  if (!props.broadcasts) return 0;
  return (props.broadcasts.page - 1) * PER_PAGE + 1;
});

const rangeMax = computed<number>(() => {
  if (!props.broadcasts) return 0;
  return Math.min(props.broadcasts.total, props.broadcasts.page * PER_PAGE);
});
</script>

<template>
  <nav
    v-if="broadcasts && broadcasts.pages > 1"
    class="flex items-center justify-between bg-gray-600 px-4 py-3 sm:px-6"
    aria-label="Pagination"
  >
    <div class="hidden sm:block">
      <p class="text-sm text-gray-300">
        Showing
        <span class="font-medium">{{ rangeMin }}</span>
        to
        <span class="font-medium">{{ rangeMax }}</span>
        of
        <span class="font-medium">{{ broadcasts.total.toLocaleString() }}</span>
        {{ broadcasts.total === 1 ? 'result' : 'results' }}
      </p>
    </div>
    <div class="flex flex-1 justify-between sm:justify-end">
      <router-link
        :to="{
          query: { page: previousPage },
        }"
        :disabled="!previousPage"
        class="relative inline-flex items-center rounded-md bg-white px-3 py-2 text-sm font-semibold ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus-visible:outline-offset-0"
        :class="{
          'text-gray-900': previousPage,
          'text-gray-400 pointer-events-none': !previousPage,
        }"
      >
        Previous
      </router-link>
      <router-link
        :to="{
          query: { page: nextPage },
        }"
        :disabled="!nextPage"
        class="relative ml-3 inline-flex items-center rounded-md bg-white px-3 py-2 text-sm font-semibold ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus-visible:outline-offset-0"
        :class="{
          'text-gray-900': nextPage,
          'text-gray-400 pointer-events-none': !nextPage,
        }"
      >
        Next
      </router-link>
    </div>
  </nav>
</template>
