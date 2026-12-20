import { describe, expect, it } from 'vitest';
import { embedFor } from './embed';

describe('embedFor', () => {
  it('reads every YouTube link shape', () => {
    for (const url of ['https://www.youtube.com/watch?v=abcDEF12345', 'https://youtu.be/abcDEF12345', 'https://www.youtube.com/live/abcDEF12345?si=x', 'https://m.youtube.com/watch?v=abcDEF12345&t=1']) {
      const e = embedFor(url);
      expect(e?.kind).toBe('youtube');
      expect(e && 'src' in e && e.src).toContain('/embed/abcDEF12345');
    }
  });
  it('embeds Facebook videos through the video plugin', () => {
    const e = embedFor('https://www.facebook.com/grassroots/videos/123456789/');
    expect(e?.kind).toBe('facebook');
    expect(e && 'src' in e && e.src).toContain(encodeURIComponent('https://www.facebook.com/grassroots/videos/123456789/'));
  });
  it('embeds Cloudflare Stream', () => {
    const e = embedFor('https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/watch');
    expect(e).toMatchObject({ kind: 'cloudflare', src: 'https://customer-abc123.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe?autoplay=true&muted=true' });
  });
  it('keeps anything else as a plain link and refuses non-links', () => {
    expect(embedFor('https://example.com/stream')).toEqual({ kind: 'link', watch: 'https://example.com/stream' });
    expect(embedFor('javascript:alert(1)')).toBeNull();
    expect(embedFor('')).toBeNull();
  });
});
