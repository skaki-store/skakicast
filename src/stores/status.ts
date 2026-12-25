import { UnlistenFn } from '@tauri-apps/api/event';
import { acceptHMRUpdate, defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { UploadQueue } from '../upload-queue';

type Status = 'Idle' | 'Broadcasting';

interface WatchProcess {
  folder: string;
  uploads: UploadQueue;
  unlisten: UnlistenFn;
}

export const useStatusStore = defineStore('status', () => {
  const rounds = ref<
    {
      tourId: number;
      roundId: number;
      watchProcess: WatchProcess;
      containsAtLeastOnePgn?: boolean;
    }[]
  >([]);

  const hasRound = (roundId: number) => {
    return rounds.value.some(round => round.roundId === roundId);
  };

  const hasTournament = (tourId: number) => {
    return rounds.value.some(round => round.tourId === tourId);
  };

  const activeCount = computed(() => rounds.value.length);

  const friendly = computed<Status>(() => {
    if (activeCount.value > 0) return 'Broadcasting';
    return 'Idle';
  });

  const getRound = (roundId: number) => {
    return rounds.value.find(round => round.roundId === roundId);
  };

  const startRound = (tourId: number, roundId: number, watchProcess: WatchProcess) => {
    rounds.value.push({
      tourId,
      roundId,
      watchProcess,
    });
  };

  const stopRound = (roundId: number) => {
    const round = getRound(roundId);
    if (round) {
      round.watchProcess.unlisten();
    }

    rounds.value = rounds.value.filter(round => round.roundId !== roundId);
  };

  const stopAll = () => {
    for (const { roundId } of [...rounds.value]) stopRound(roundId);
  };

  const setRoundContainsAtLeastOnePgn = (roundId: number) => {
    const round = getRound(roundId);
    if (round) {
      round.containsAtLeastOnePgn = true;
    }
  };

  const roundContainsAtLeastOnePgn = (roundId: number): boolean => {
    const round = getRound(roundId);
    return round?.containsAtLeastOnePgn ?? false;
  };

  return {
    activeCount,
    friendly,
    getRound,
    hasRound,
    hasTournament,
    startRound,
    stopRound,
    stopAll,
    setRoundContainsAtLeastOnePgn,
    roundContainsAtLeastOnePgn,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useStatusStore, import.meta.hot));
}
