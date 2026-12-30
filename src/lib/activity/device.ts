/** "iPhone · Safari": enough to tell a phone problem from a laptop problem. */
export function deviceLabel(ua: string): string {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Бусад';
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return browser ? `${os} · ${browser}` : os;
}

/** Browser noise and Next.js control flow that are not problems for the user. */
export const isNoise = (m: string) => !m || /NEXT_REDIRECT|NEXT_NOT_FOUND|ResizeObserver loop|AbortError|^Script error\.?$/.test(m);
export const isNetwork = (m: string) => /Failed to fetch|Load failed|NetworkError|network connection/i.test(m);
