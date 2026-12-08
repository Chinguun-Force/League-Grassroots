import { NextResponse, type NextRequest } from 'next/server';

// Session handling and role routing were done with Supabase Auth (archive/supabase/src/middleware.ts):
// signed-out users → /login, moderators → /moderator, statisticians → /.
// Until a database and auth are connected, every request passes through; pages fall back to /login on their own.
export function middleware(request: NextRequest) {
  return NextResponse.next({ request });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|sw.js|manifest.webmanifest|api/mock).*)'],
};
