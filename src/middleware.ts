import { NextResponse, type NextRequest } from 'next/server';

// Session handling and role routing were done with Supabase Auth (archive/supabase/src/middleware.ts):
// signed-out users → /login, moderators → /moderator, statisticians → /.
// Until a database and auth are connected, every request passes through; pages fall back to /login on their own.
export function middleware(request: NextRequest) {
  return NextResponse.next({ request });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|favicon-16x16.png|favicon-32x32.png|apple-touch-icon.png|android-chrome-192x192.png|android-chrome-512x512.png|sw.js|manifest.webmanifest|api/mock).*)'],
};
