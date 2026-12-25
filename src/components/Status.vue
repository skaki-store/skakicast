<script setup lang="ts">
import { useUserStore } from '../stores/user';
import ConnectSite from './ConnectSite.vue';
import Dashboard from './Dashboard.vue';
import { useStatusStore } from '../stores/status';

const user = useUserStore();
const status = useStatusStore();
</script>

<template>
  <ConnectSite v-if="!user.isConnected()" />
  <!-- also shown while disconnected if folders are still being watched -->
  <Dashboard v-if="user.isConnected() || status.activeCount > 0" />
</template>
