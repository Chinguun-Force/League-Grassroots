// Mock Grassroots API (dev only). Set GRASSROOTS_API_URL=http://localhost:3000/api/mock/grassroots
// to test the import end-to-end. Disabled in production unless MOCK_GRASSROOTS=1.
import { children, classes, districts } from '@/mock/grassroots-data';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ resource: string }> }) {
  if (process.env.NODE_ENV === 'production' && process.env.MOCK_GRASSROOTS !== '1') {
    return Response.json({ error: 'disabled' }, { status: 404 });
  }
  const { resource } = await params;
  const data = { districts, classes, children }[resource as 'districts' | 'classes' | 'children'];
  if (!data) return Response.json({ error: 'not_found' }, { status: 404 });
  return Response.json(data);
}
