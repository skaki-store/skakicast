<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { toast } from 'vue3-toastify';
import { connectToSite } from '../connect';
import { useUserStore } from '../stores/user';

const user = useUserStore();

const address = ref(user.site?.url ?? '');
const error = ref('');
const attempt = ref<AbortController | null>(null);

async function connect() {
  if (!address.value.trim()) {
    error.value = 'Enter the address of your site';
    return;
  }

  const controller = new AbortController();
  attempt.value = controller;
  error.value = '';
  try {
    const connection = await connectToSite(address.value, controller.signal);
    if (connection) {
      await user.connect(connection.site, connection.user, connection.token);
      toast.success(`Connected to ${connection.site.name}`);
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    attempt.value = null;
  }
}

onBeforeUnmount(() => attempt.value?.abort());
</script>

<template>
  <div class="mx-auto my-20 max-w-md text-center">
    <img src="../assets/logo.svg" alt="" class="mx-auto h-20" />
    <h3 class="mt-4 text-xl font-semibold text-gray-200">
      {{ user.site ? `Connect to ${user.site.name} again` : 'Welcome to SkakiCast' }}
    </h3>
    <p class="mt-1 text-sm text-gray-300">
      Enter the address of the WordPress site that shows your tournaments. The SkakiCast plugin must be installed there.
    </p>

    <form class="mt-6" @submit.prevent="connect">
      <label for="site" class="sr-only">Site address</label>
      <input
        id="site"
        v-model="address"
        type="text"
        inputmode="url"
        autocomplete="off"
        spellcheck="false"
        placeholder="www.yourclub.org"
        :disabled="attempt !== null"
        class="block w-full rounded-md bg-white/5 px-3 py-2 text-white outline-1 -outline-offset-1 outline-white/10 placeholder:text-gray-500 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-500 disabled:opacity-60"
        @input="error = ''"
      />
      <p v-if="error" role="alert" class="mt-2 text-sm text-red-400">{{ error }}</p>

      <template v-if="attempt">
        <p class="mt-4 text-sm text-gray-300">
          Your browser opens. Log in to the site there and approve this computer.
        </p>
        <button
          type="button"
          class="mt-4 rounded-md bg-white/10 px-6 py-2 font-semibold text-white hover:bg-white/20"
          @click="attempt.abort()"
        >
          Cancel
        </button>
      </template>
      <button
        v-else
        type="submit"
        class="mt-4 rounded-md bg-indigo-600 px-8 py-3 font-semibold text-white shadow-xs hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Connect
      </button>
    </form>
  </div>
</template>
