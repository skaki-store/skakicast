<script setup lang="ts">
import { ref } from 'vue';
import { toast } from 'vue3-toastify';
import { api } from '../client';
import { RouteNames, router } from '../router';

const emit = defineEmits<{ close: [] }>();

const form = ref({ name: '', description: '', delay: 0 });
const saving = ref(false);

async function save() {
  saving.value = true;
  try {
    const tournament = await api.createTournament({ ...form.value, delay: Number(form.value.delay) || 0 });
    router.push({ name: RouteNames.Tournament, params: { id: tournament.id } });
  } catch (error) {
    toast.error((error as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <form class="mb-6 max-w-xl space-y-4 bg-gray-700 p-6" @submit.prevent="save">
    <h3 class="text-lg font-semibold text-white">New tournament</h3>
    <label class="block text-sm font-medium text-white">
      Name
      <input
        v-model="form.name"
        type="text"
        required
        maxlength="200"
        class="mt-1 block w-full rounded-md bg-white/5 px-3 py-1.5 text-white outline-1 -outline-offset-1 outline-white/10 placeholder:text-gray-500 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-500 sm:text-sm/6 [color-scheme:dark]"
      />
    </label>
    <label class="block text-sm font-medium text-white">
      Description (optional)
      <textarea
        v-model="form.description"
        rows="3"
        maxlength="5000"
        class="mt-1 block w-full rounded-md bg-white/5 px-3 py-1.5 text-white outline-1 -outline-offset-1 outline-white/10 placeholder:text-gray-500 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-500 sm:text-sm/6 [color-scheme:dark]"
      ></textarea>
    </label>
    <label class="block text-sm font-medium text-white">
      Delay in minutes
      <input
        v-model="form.delay"
        type="number"
        min="0"
        max="60"
        class="mt-1 block w-full rounded-md bg-white/5 px-3 py-1.5 text-white outline-1 -outline-offset-1 outline-white/10 placeholder:text-gray-500 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-500 sm:text-sm/6 [color-scheme:dark]"
      />
      <span class="mt-1 block font-normal text-gray-400">Visitors see the moves this much later. 0 = at once.</span>
    </label>
    <div class="flex gap-2">
      <button
        type="submit"
        :disabled="saving"
        class="inline-flex items-center rounded-md bg-indigo-500 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-60"
      >
        Create
      </button>
      <button
        type="button"
        class="inline-flex items-center rounded-md bg-white/10 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-white/20"
        @click="emit('close')"
      >
        Cancel
      </button>
    </div>
  </form>
</template>
