import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link';
import { toast } from 'vue3-toastify';
import { DEEP_LINK_SCHEME } from './config';
import { router } from './router';
import { isSameSite } from './site';
import { useUserStore } from './stores/user';
import { DeepLink } from './types';

export async function listenForDeepLinks() {
  // check if deep link was requested before the app was started
  const startUrls = await getCurrent();
  if (startUrls) openDeepLinks(startUrls);

  // listen for deep links while the app is running
  await onOpenUrl(openDeepLinks);
}

export function parseDeepLink(url: string): DeepLink {
  const separator = url.indexOf(':/');
  if (separator < 1) {
    throw new Error(`Invalid deep link: ${url}`);
  }
  return { scheme: url.slice(0, separator), path: url.slice(separator + 2) || '/' };
}

/** Links come from "Open in SkakiCast" in wp-admin: skakicast://rounds/12?site=https%3A%2F%2F… */
export function openDeepLinks(urls: string[]) {
  for (const url of urls) {
    try {
      openDeepLink(parseDeepLink(url));
    } catch (error) {
      console.error(error);
    }
  }
}

function openDeepLink(link: DeepLink) {
  const [path, query = ''] = link.path.split('?', 2);
  const site = new URLSearchParams(query).get('site');
  const target = /^\/(rounds|events)\/\d+\/?$/.test(path) ? path : null;
  if (link.scheme !== DEEP_LINK_SCHEME || !target || !site) return;

  const user = useUserStore();
  if (!user.site || !user.isConnected()) {
    toast.info(`Connect to ${site} first, then open the link again.`, { autoClose: false });
  } else if (!isSameSite(site, user.site.url)) {
    // Never switch by itself: any web page can contain such a link.
    toast.error(`This link is for ${site}, but the app is connected to ${user.site.url}.`, { autoClose: false });
  } else {
    router.push(target);
  }
}
