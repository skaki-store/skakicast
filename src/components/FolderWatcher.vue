<script setup lang="ts">
import { open } from '@tauri-apps/plugin-dialog';
import { computed } from 'vue';
import { openPath } from '@tauri-apps/plugin-opener';
import { toast } from 'vue3-toastify';
import { useLogStore } from '../stores/logs';
import { useStatusStore } from '../stores/status';
import { RoundWithTournament } from '../types';
import { fileList, isMultiGamePgn } from '../upload';
import { startWatching } from '../watching';

const logs = useLogStore();
const status = useStatusStore();

const props = defineProps<{
  round: RoundWithTournament;
}>();

const roundStatus = computed(() => status.getRound(props.round.id));

async function selectPgnFolder() {
  const selected = await open({ directory: true });
  if (typeof selected !== 'string') return;

  try {
    const files = await fileList(selected, true);
    if (files.filter(isMultiGamePgn).length > 1) {
      toast.error(
        `Multiple games.pgn files were found within the selected folder (${selected}).
         Make sure you select the Round folder and not the Tournament folder.`,
        {
          autoClose: false,
        },
      );
      return;
    }

    await startWatching(props.round.event.id, props.round.id, props.round.name, selected);
  } catch (error) {
    toast.error(`The folder could not be watched: ${error}`, { autoClose: false });
  }
}

function resetAndReupload() {
  if (!roundStatus.value) return;
  toast.info('Resetting round and re-uploading PGNs');
  logs.info(`${props.round.name}: resetting round and re-uploading PGNs`);
  roundStatus.value.watchProcess.uploads.requestReset();
}
</script>

<template>
  <div v-if="roundStatus">
    <div class="border-l-8 border-green-900 bg-green-800 text-gray-50 p-4">
      <div class="flex">
        <div class="ml-3">
          <p class="font-bold">This round is being broadcast.</p>
          <p>
            Currently watching folder:
            <a class="underline" href="" @click.prevent="openPath(roundStatus.watchProcess.folder)">{{
              roundStatus.watchProcess.folder
            }}</a>
          </p>

          <div class="mt-4 gap-2 flex">
            <button
              type="button"
              @click="status.stopRound(round.id)"
              class="rounded-md bg-gray-500 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-gray-400"
            >
              Stop watching this folder
            </button>
            <button
              type="button"
              @click="resetAndReupload"
              class="rounded-md bg-gray-500 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-gray-400"
            >
              Reset round + Re-upload game PGNs
            </button>
          </div>
        </div>
      </div>
    </div>
    <div
      v-if="!status.roundContainsAtLeastOnePgn(round.id)"
      class="bg-yellow-100 border-l-8 border-yellow-500 text-yellow-700 p-4 my-4"
    >
      <p>
        Warning: No <code>*.pgn</code> file(s) found in the selected folder
        <br />
        Ensure you have selected the folder for the <strong>round</strong>'s PGN files and not the parent
        <strong>tournament</strong> folder.
      </p>
    </div>
  </div>

  <div v-else class="border-gray-700 border-2 p-6 my-4">
    <h3 class="text-white text-xl mb-2">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        class="inline-block w-4 h-4"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
        />
      </svg>
      Upload PGN
    </h3>
    <p class="text-gray-300">As game PGNs are written to a folder, they are uploaded to your site automatically.</p>
    <form class="mt-2">
      <button
        @click="selectPgnFolder"
        class="rounded-md bg-teal-500 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500"
        type="button"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="1.5"
          stroke="currentColor"
          class="inline-block w-4 h-4"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M12 10.5v6m3-3H9m4.06-7.19l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z"
          />
        </svg>
        Select Folder
      </button>
    </form>
  </div>
</template>
