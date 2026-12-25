/** Same rule as the plugin: plain HTTP only for sites on this or a test computer. */
export function isLocalHost(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname) || /\.(localhost|local|test)$/.test(hostname);
}

/** Turns what the user typed into addresses where WordPress may live, most likely first. */
export function siteCandidates(input: string): string[] {
  const text = input.trim();
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  const url = new URL(hasScheme ? text : `https://${text}`);

  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
    throw new TypeError('Invalid URL');
  }
  if (isLocalHost(url.hostname)) {
    if (!hasScheme) url.protocol = 'http:';
  } else {
    url.protocol = 'https:';
  }

  const path = url.pathname.replace(/\/(wp-admin|wp-login\.php|wp-json)(\/.*)?$/, '').replace(/\/+$/, '');
  return [...new Set([url.origin + path, url.origin])];
}

/** Compares site addresses, ignoring http/https, "www." and a trailing slash. */
export function isSameSite(a: string, b: string): boolean {
  const key = (value: string) => {
    const url = new URL(value);
    return url.host.replace(/^www\./, '') + url.pathname.replace(/\/+$/, '');
  };
  try {
    return key(a) === key(b);
  } catch {
    return false;
  }
}
