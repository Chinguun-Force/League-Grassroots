import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { homeFor } from '@/lib/roles';

// Refreshes the Supabase session cookie and sends signed-out users to /login.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list: { name: string; value: string; options: CookieOptions }[]) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  const isLogin = request.nextUrl.pathname.startsWith('/login');
  // the public live page, the OBS overlay and their data need no sign-in (only games marked public are served)
  const isPublic = /^\/(live|overlay|api\/live)(\/|$)/.test(request.nextUrl.pathname);

  if (!user && !isLogin && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }
  // Send each role to its own home before any page renders (no flash of the statistician screen).
  const path = request.nextUrl.pathname;
  if (user && (isLogin || path === '/')) {
    const { data: p } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
    const home = homeFor(p?.role);
    if (path !== home) {
      const url = request.nextUrl.clone();
      url.pathname = home;
      url.search = '';
      const redirect = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
      return redirect;
    }
  }
  return response;
}

export const config = {
  // skip static files, the service worker and the manifest (offline shell), and the mock Grassroots API
  matcher: ['/((?!_next/static|_next/image|favicon.ico|favicon-16x16.png|favicon-32x32.png|apple-touch-icon.png|android-chrome-192x192.png|android-chrome-512x512.png|sw.js|manifest.webmanifest|api/mock).*)'],
};
