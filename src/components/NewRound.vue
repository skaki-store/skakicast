<script setup lang="ts">
import { ref } from 'vue';
import { toast } from 'vue3-toastify';
import { api } from '../client';
import { RouteNames, router } from '../router';

const props = defineProps<{ tournamentId: number; suggestedName: string }>();
const emit = defineEmits<{ close: [] }>();

const form = ref({ name: props.suggestedName, startsAt: '' });
const saving = ref(false);

async function save() {
  saving.value = true;
  try {
    const round = await api.createRound(props.tournamentId, {
      name: form.value.name,
      starts_at: form.value.startsAt ? new Date(form.value.startsAt).getTime() : null,
    });
    router.push({ name: RouteNames.Round, params: { id: round.id } });
  } catch (error) {
    toast.error((error as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <form class="mb-6 max-w-xl space-y-4 bg-gray-700 p-6" @submit.prevent="save">
    <h3 class="text-lg font-semibold text-white">New round</h3>
    <label class="block text-sm font-medium text-white">
      Name
      <input
        v-model="form.name"
        type="text"
        required
        maxlength="150"
        class="mt-1 block w-full rounded-md bg-white/5 px-3 py-1.5 text-white outline-1 -outline-offset-1 outline-white/10 placeholder:text-gray-500 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-500 sm:text-sm/6 [color-scheme:dark]"
      />
    </label>
    <label class="block text-sm font-medium text-white">
      Starts (optional)
      <input
        v-model="form.startsAt"
        type="datetime-local"
        class="mt-1 block w-full rounded-md bg-white/5 px-3 py-1.5 text-white outline-1 -outline-offset-1 outline-white/10 placeholder:text-gray-500 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-500 sm:text-sm/6 [color-scheme:dark]"
      />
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
