import { watch } from '@tauri-apps/plugin-fs';
import { markRaw } from 'vue';
import { api } from './client';
import { useLogStore } from './stores/logs';
import { useStatusStore } from './stores/status';
import { fileList, isMultiGamePgn, isPgnFile, uploadFolderToRound } from './upload';
import { UploadQueue } from './upload-queue';
import { isWrite } from './watcher';

/** Upload the PGN files of a folder to a round now and whenever they change, until stopped. */
export async function startWatching(tourId: number, roundId: number, roundName: string, folder: string): Promise<void> {
  const logs = useLogStore();
  const status = useStatusStore();
  if (status.hasRound(roundId)) return;

  const uploads = markRaw(
    new UploadQueue(
      () => uploadFolderToRound(roundId, folder),
      async () => {
        await api.resetRound(roundId);
      },
      {
        failed: message => logs.error(`${roundName}: upload failed, trying again. ${message}`),
        recovered: () => logs.info(`${roundName}: uploading again`, 'green'),
      },
    ),
  );

  const stopWatching = await watch(
    folder,
    event => {
      if (isWrite(event) && event.paths.some(isPgnFile)) {
        status.setRoundContainsAtLeastOnePgn(roundId);
        uploads.request();
      }
    },
    { recursive: true, delayMs: 1000 },
  );

  // games.pgn is often on a network drive, where changes are not always reported
  const forceUpload = setInterval(async () => {
    const files = await fileList(folder).catch(() => []);
    const pgnFiles = files.filter(isPgnFile);
    if (pgnFiles.length > 0 && pgnFiles.every(isMultiGamePgn)) uploads.request();
  }, 60_000);

  const tick = setInterval(() => uploads.tick(), 1000);

  status.startRound(tourId, roundId, {
    folder,
    uploads,
    unlisten: () => {
      uploads.stop();
      stopWatching();
      clearInterval(forceUpload);
      clearInterval(tick);
    },
  });

  const files = await fileList(folder, true).catch(() => []);
  if (files.some(isPgnFile)) {
    status.setRoundContainsAtLeastOnePgn(roundId);
    uploads.request(); // moves made while the app was closed
  }
}
