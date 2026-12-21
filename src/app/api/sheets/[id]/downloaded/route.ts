import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { splitSheetKeys } from '@/lib/sheets/keys';

/**
 * 악보를 내려받았다고 기록한다(곡별 다운로드 수).
 * POST /api/sheets/[id]/downloaded   본문 { "key": "Dm" } 또는 { "key": "전체" }
 *
 * 무료 악보는 화면이 파일 주소로 바로 이동하고 그 응답은 잠깐 캐시되므로,
 * 파일 라우트가 아니라 버튼을 누를 때 따로 이 주소로 알린다.
 * 숫자는 sheets 문서가 아니라 sheetStats/{id} 에 둔다(관리자가 악보를 저장해도 지워지지 않게).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!adminDb) return NextResponse.json({ error: 'Database not available' }, { status: 503 });

  let key = '전체';
  try {
    const body = await request.json();
    if (typeof body?.key === 'string') key = body.key.trim();
  } catch {
    // 본문이 없으면 전체 내려받기로 본다
  }

  try {
    const snap = await adminDb.collection('sheets').doc(id).get();
    if (!snap.exists) return NextResponse.json({ error: '악보를 찾을 수 없습니다.' }, { status: 404 });
    // 실제 있는 키 이름만 받는다(아무 글자나 칸으로 쌓이지 않게)
    if (key !== '전체' && !splitSheetKeys(snap.data()?.key).includes(key)) key = '전체';

    await adminDb.collection('sheetStats').doc(id).set(
      {
        downloads: FieldValue.increment(1),
        byKey: { [key]: FieldValue.increment(1) },
        lastDownloadedAt: Date.now(),
      },
      { merge: true },
    );
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Sheet download count error:', error);
    return NextResponse.json({ error: 'Failed to record download' }, { status: 500 });
  }
}
