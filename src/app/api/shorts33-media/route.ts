import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';

// 아이빅 33 묵상 위젯이 유튜브 대신 사이트에서 직접 틀 영상 파일 목록 { 유튜브 영상 ID: mp4 주소 }.
// 맥 정기 작업(~/.local/share/ibig-jobs/ibig-s33-media.mjs)이 우리 채널 공개 영상을 받아
// Firebase Storage public/shorts33/에 올리고 Firestore settings/shorts33Media.map에 적습니다.
// 목록에 없는 영상은 위젯이 지금처럼 유튜브로 틉니다.
export const revalidate = 300;

export async function GET() {
  if (!adminDb) return NextResponse.json({ map: {} });
  try {
    const snap = await adminDb.collection('settings').doc('shorts33Media').get();
    const raw = (snap.data()?.map ?? {}) as Record<string, unknown>;
    const map: Record<string, string> = {};
    for (const [id, url] of Object.entries(raw)) {
      if (/^[\w-]{11}$/.test(id) && typeof url === 'string' && url.startsWith('https://firebasestorage.googleapis.com/')) map[id] = url;
    }
    return NextResponse.json({ map }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' } });
  } catch (e) {
    console.error('33 묵상 영상 목록 읽기 실패:', e);
    return NextResponse.json({ map: {} });
  }
}
