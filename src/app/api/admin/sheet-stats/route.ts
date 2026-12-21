import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyAdmin, isErrorResponse } from '@/lib/api-auth';

export interface SheetStat {
  downloads: number;
  byKey: Record<string, number>;
  lastDownloadedAt?: number;
}

/** 관리자 화면용: 악보별 다운로드 수 전체. GET /api/admin/sheet-stats → { [sheetId]: SheetStat } */
export async function GET(request: Request) {
  const auth = await verifyAdmin(request);
  if (isErrorResponse(auth)) return auth;
  if (!adminDb) return NextResponse.json({ error: 'Database not available' }, { status: 503 });

  const snap = await adminDb.collection('sheetStats').get();
  const stats: Record<string, SheetStat> = {};
  snap.forEach((d) => {
    const x = d.data();
    stats[d.id] = { downloads: x.downloads || 0, byKey: x.byKey || {}, lastDownloadedAt: x.lastDownloadedAt };
  });
  return NextResponse.json(stats, { headers: { 'Cache-Control': 'private, no-store' } });
}
