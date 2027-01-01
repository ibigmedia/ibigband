import { NextResponse } from 'next/server';
import { PDFDocument } from 'pdf-lib';
import { adminDb } from '@/lib/firebase/admin';
import { corsHeaders, handlePreflight } from '@/lib/api/cors';
import { verifyUser, isErrorResponse } from '@/lib/api-auth';
import { canDownloadPremiumSheet } from '@/lib/sheets/access';
import { pagesForKey, splitSheetKeys } from '@/lib/sheets/keys';

export const OPTIONS = handlePreflight;

/** 서버가 엉뚱한 주소에 접속하지 않도록, 우리 Firebase Storage 파일만 가져온다 */
function isOwnStorageUrl(value: string): boolean {
  const bucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!bucket || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.origin === 'https://firebasestorage.googleapis.com'
    && url.pathname.startsWith(`/v0/b/${bucket}/o/`);
}

/**
 * 악보 PDF 파일을 바로 내려 주는 라우트.
 * GET /api/sheets/[id]/file            → 전체 PDF (화면에서 보기용)
 * GET /api/sheets/[id]/file?key=2      → 두 번째 키만 잘라서 내려받기
 * GET /api/sheets/[id]/file?download=1 → 전체 PDF 내려받기
 *
 * 권한 규칙은 /download 와 같다(프리미엄은 멤버십 또는 구매한 사람만).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cors = corsHeaders(request.headers.get('origin'));
  const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: cors });

  if (!adminDb) return fail('Database not available', 503);

  const query = new URL(request.url).searchParams;
  const keyParam = query.get('key');

  const verified = await verifyUser(request);
  if (isErrorResponse(verified)) return verified;

  try {
    const snap = await adminDb.collection('sheets').doc(id).get();
    const data = snap.data() as
      | { title?: string; key?: string; isPremiumOnly?: boolean; pdfUrl?: string }
      | undefined;
    if (!data) return fail('악보를 찾을 수 없습니다.', 404);
    if (data.isPremiumOnly && !(await canDownloadPremiumSheet(verified, id))) {
      return fail('프리미엄 전용 악보입니다.', 403);
    }
    if (!data.pdfUrl) return fail('해당 파일이 등록되어 있지 않습니다.', 404);

    if (!isOwnStorageUrl(data.pdfUrl)) return fail('악보 파일 주소가 올바르지 않습니다.', 502);

    const source = await fetch(data.pdfUrl, { cache: 'no-store', redirect: 'error' });
    if (!source.ok || !source.body) return fail('악보 파일을 가져오지 못했습니다.', 502);

    const title = (data.title || 'sheet').normalize('NFC').trim();
    let body: BodyInit = source.body;
    let fileName = `${title}.pdf`;

    if (keyParam !== null) {
      const keys = splitSheetKeys(data.key);
      const index = Number(keyParam) - 1;
      const original = await PDFDocument.load(await source.arrayBuffer());
      const pages = Number.isInteger(index)
        ? pagesForKey(original.getPageCount(), keys.length, index)
        : null;
      // 키마다 쪽 수가 달라 똑같이 나눌 수 없으면 422(파일은 있음, 전체 받기는 됨)
      if (!pages) return fail("이 키만 따로 나눠 받을 수 없는 악보입니다. '모든 키 한 번에 내려받기'로 받아 주세요.", 422);

      const single = await PDFDocument.create();
      (await single.copyPages(original, pages)).forEach((page) => single.addPage(page));
      single.setTitle(`${title} (${keys[index]} Key)`);
      body = new Blob([(await single.save()) as Uint8Array<ArrayBuffer>]);
      fileName = `${title} (${keys[index]} Key).pdf`;
    }

    const attach = keyParam !== null || query.get('download') === '1';
    const safeName = fileName.replace(/[\\/:*?"<>|]/g, '_');
    const encoded = encodeURIComponent(safeName).replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    return new NextResponse(body, {
      headers: {
        ...cors,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${attach ? 'attachment' : 'inline'}; filename="sheet.pdf"; filename*=UTF-8''${encoded}`,
        // 무료 악보만 잠깐 저장해 둔다. 프리미엄은 사람마다 권한이 달라 저장하지 않는다.
        'Cache-Control': data.isPremiumOnly ? 'private, no-store' : 'public, max-age=60, s-maxage=300',
      },
    });
  } catch (error) {
    console.error('Sheets file API error:', error);
    return fail('Failed to load sheet file', 500);
  }
}
