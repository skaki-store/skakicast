/** Version of the plugin's REST API this app speaks. */
export const API_VERSION = 1;

export const DEEP_LINK_SCHEME = 'skakicast';

export const UPSTREAM_URL = 'https://github.com/lichess-org/broadcaster';

/**
 * Where the source of this build can be found (AGPL-3.0, section 13). Set VITE_SOURCE_URL when
 * building a release.
 */
export const SOURCE_URL: string = import.meta.env.VITE_SOURCE_URL || '';
