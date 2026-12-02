export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ ok: true, service: 'league.grassroots.mn', version: 1 });
}
