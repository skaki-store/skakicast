/** Version of the plugin's REST API this app speaks. */
export const API_VERSION = 1;

export const DEEP_LINK_SCHEME = 'skakicast';

export const UPSTREAM_URL = 'https://github.com/lichess-org/broadcaster';

/** Where users get the source of this build, as the AGPL requires. Forks set VITE_SOURCE_URL. */
export const SOURCE_URL: string = import.meta.env.VITE_SOURCE_URL || 'https://github.com/skaki-store/skakicast';
