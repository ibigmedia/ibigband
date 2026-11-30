import 'server-only';
import { adminDb } from '@/lib/firebase/admin';
import type { MusicAlbum } from '@/types/music';

// 서버에서 미리 그리는 페이지용 Firestore 읽기 (관리자 SDK). 실패하면 빈 목록 → 화면은 기존처럼 브라우저에서 다시 읽음.

/** Firestore 시각 값(Timestamp)을 숫자로 바꿔 화면으로 넘길 수 있게 */
function plain<T>(value: unknown): T {
  return JSON.parse(JSON.stringify(value, (_k, v) => (v && typeof v === 'object' && typeof v.toMillis === 'function' ? v.toMillis() : v)));
}

/** 음반 전체 (전역 음악 플레이어와 같은 순서: 발매일 최신순) */
export async function getMusicAlbumsServer(): Promise<MusicAlbum[]> {
  if (!adminDb) return [];
  try {
    const snap = await adminDb.collection('music').get();
    const albums = snap.docs.map((d) => plain<MusicAlbum>({ id: d.id, ...d.data() }));
    return albums.sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime());
  } catch (e) {
    console.error('음반 목록 읽기 실패:', e);
    return [];
  }
}

export type BlogCard = { id: string; title: string; excerpt: string; imageUrl?: string; category?: string; tags?: string[] };

/** 묵상 저널 목록 카드용 (본문 전체는 넘기지 않고 요약만) */
export async function getBlogCardsServer(): Promise<BlogCard[]> {
  if (!adminDb) return [];
  try {
    const snap = await adminDb.collection('blogs').orderBy('createdAt', 'desc').get();
    return snap.docs.map((d) => {
      const b = d.data();
      const text = String(b.excerpt || String(b.content || '').replace(/<[^>]+>/g, ' ')).replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        id: d.id,
        title: String(b.title || '').normalize('NFC'),
        excerpt: text.normalize('NFC').slice(0, 220),
        imageUrl: b.imageUrl || undefined,
        category: b.category || undefined,
        tags: Array.isArray(b.tags) ? b.tags.slice(0, 2).map(String) : undefined,
      };
    });
  } catch (e) {
    console.error('저널 목록 읽기 실패:', e);
    return [];
  }
}
