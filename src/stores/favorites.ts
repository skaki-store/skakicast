import { defineStore } from 'pinia';

export type PinnedBroadcast = {
  id: number;
  name: string;
};

export const useFavoritesStore = defineStore('favorites', {
  state: () => ({
    pinnedBroadcasts: [] as PinnedBroadcast[],
  }),
  actions: {
    togglePin(id: number, name: string) {
      if (this.isBroadcastPinned(id)) {
        this.unpinBroadcast(id);
      } else {
        this.pinnedBroadcasts.push({ id, name });
      }
    },
    unpinBroadcast(id: number) {
      this.pinnedBroadcasts = this.pinnedBroadcasts.filter(b => b.id !== id);
    },
    isBroadcastPinned(id: number): boolean {
      return this.pinnedBroadcasts.some(b => b.id === id);
    },
    clear() {
      this.pinnedBroadcasts = [];
    },
  },
  persist: true,
});
