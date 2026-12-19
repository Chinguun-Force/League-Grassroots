// Turns the stream link a moderator pastes into something the live page can embed.
// YouTube and Facebook stay free; Cloudflare Stream is the paid, ad-free option on our own page.

export type Embed =
  | { kind: 'youtube'; src: string; watch: string }
  | { kind: 'facebook'; src: string; watch: string }
  | { kind: 'cloudflare'; src: string; watch: string }
  | { kind: 'link'; watch: string };

export function embedFor(raw: string | null | undefined): Embed | null {
  const s = (raw ?? '').trim();
  if (!s) return null;
  let u: URL;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^www\.|^m\./, '');

  // YouTube: watch?v=, youtu.be/, /live/<id>, /embed/<id>, /shorts/<id>
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (u.searchParams.get('v')) id = u.searchParams.get('v')!;
    else {
      const m = u.pathname.match(/^\/(live|embed|shorts)\/([\w-]{6,})/);
      if (m) id = m[2];
    }
    if (/^[\w-]{6,}$/.test(id)) {
      return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0`, watch: `https://www.youtube.com/watch?v=${id}` };
    }
    return { kind: 'link', watch: u.toString() };
  }

  // Facebook videos and lives (facebook.com/<page>/videos/<id>, fb.watch/…)
  if (host === 'facebook.com' || host === 'fb.watch') {
    const href = encodeURIComponent(u.toString());
    return { kind: 'facebook', src: `https://www.facebook.com/plugins/video.php?href=${href}&show_text=false&autoplay=true&mute=true`, watch: u.toString() };
  }

  // Cloudflare Stream: customer-<code>.cloudflarestream.com/<video id>/(iframe|watch|manifest/…)
  if (host.endsWith('.cloudflarestream.com') || host === 'iframe.videodelivery.net') {
    const id = host === 'iframe.videodelivery.net' ? u.pathname.split('/')[1] : u.pathname.split('/')[1];
    if (id && /^[a-f0-9]{32}$/i.test(id)) {
      const base = host === 'iframe.videodelivery.net' ? 'https://iframe.videodelivery.net' : `https://${u.hostname}`;
      return { kind: 'cloudflare', src: `${base}/${id}/iframe?autoplay=true&muted=true`, watch: `${base}/${id}/watch` };
    }
  }

  return { kind: 'link', watch: u.toString() };
}
