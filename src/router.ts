import { createRouter, createWebHistory } from 'vue-router';
import BroadcastView from './components/BroadcastView.vue';
import MyTournaments from './components/MyTournaments.vue';
import NotFound from './components/NotFound.vue';
import Round from './components/Round.vue';
import Settings from './components/Settings.vue';
import Status from './components/Status.vue';

export enum RouteNames {
  Home = 'Home',
  Settings = 'Settings',
  NotFound = 'NotFound',
  Tournaments = 'Tournaments',
  Tournament = 'Tournament',
  Round = 'Round',
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: Status,
      name: RouteNames.Home,
    },
    {
      path: '/settings',
      component: Settings,
      name: RouteNames.Settings,
    },
    {
      path: '/events',
      component: MyTournaments,
      name: RouteNames.Tournaments,
    },
    {
      path: '/events/:id(\\d+)',
      component: BroadcastView,
      name: RouteNames.Tournament,
    },
    {
      path: '/rounds/:id(\\d+)',
      component: Round,
      name: RouteNames.Round,
    },
    {
      path: '/:pathMatch(.*)*',
      component: NotFound,
      name: RouteNames.NotFound,
    },
  ],
});
