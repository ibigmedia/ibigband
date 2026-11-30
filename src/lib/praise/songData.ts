import 'server-only';
import { unstable_cache } from 'next/cache';
import { adminDb } from '@/lib/firebase/admin';
import { PRAISE_FEED_TAG } from '@/lib/youtube/praiseFeed';
import type { PraiseLink, PraiseSongExtras } from '@/types/praise';
import type { MusicAlbum } from '@/types/music';

// 곡 페이지(/praise/[videoId])에 붙일 자료 모으기: 가사 · 음원 · 악보.
// 우선순위: 관리자가 praiseLinks에 저장한 값 → 자동 연결(3s3k.org 가사, sheets.youtubeId) → 음원 트랙에 든 가사.

const REVALIDATE = 900;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

type ThreeSSong = { youtube_id?: string; title?: string; lyrics?: string; intro?: string };

/** 3s3k.org 운영실 공개 찬양 목록 (영상 ID → 가사·소개). 실패하면 빈 목록 */
async function fetch3s3kSongs(): Promise<Map<string, ThreeSSong>> {
  try {
    const res = await fetch('https://3s3k.org/api/public/design?ibig=band-songs', {
      next: { revalidate: 3600, tags: [PRAISE_FEED_TAG] },
    });
    if (!res.ok) return new Map();
    const data = (await res.json()) as { songs?: ThreeSSong[]; new_songs?: ThreeSSong[] };
    const map = new Map<string, ThreeSSong>();
    for (const s of [...(data.songs ?? []), ...(data.new_songs ?? [])]) {
      if (s.youtube_id && !map.has(s.youtube_id)) map.set(s.youtube_id, s);
    }
    return map;
  } catch (e) {
    console.error('3s3k 찬양 목록 읽기 실패:', e);
    return new Map();
  }
}

/** 3s3k.org에 가사가 있는 영상 ID 모음 (관리자 화면 표시용) */
export async function get3s3kLyricsIds(): Promise<string[]> {
  const songs = await fetch3s3kSongs();
  return [...songs.values()].filter((s) => s.lyrics?.trim()).map((s) => s.youtube_id as string);
}

/** 연결된 음원 트랙에 가사가 들어 있는 영상 ID 모음 (관리자 화면 표시용, 곡 페이지와 같은 기준) */
export async function getTrackLyricsIds(links: Record<string, PraiseLink>): Promise<string[]> {
  if (!adminDb) return [];
  const albumIds = [...new Set(Object.values(links).map((l) => l.albumId).filter((id): id is string => Boolean(id)))];
  const albums = new Map<string, MusicAlbum>();
  await Promise.all(albumIds.map(async (id) => {
    const snap = await adminDb!.collection('music').doc(id).get();
    if (snap.exists) albums.set(id, snap.data() as MusicAlbum);
  }));
  return Object.entries(links)
    .filter(([, l]) => {
      const track = l.albumId && l.trackId ? albums.get(l.albumId)?.tracks?.find((t) => t.id === l.trackId) : undefined;
      return Boolean(track?.versions?.some((v) => v.lyrics?.trim()));
    })
    .map(([videoId]) => videoId);
}

/** praiseLinks 전체 (관리자 화면용, 캐시 없음) */
export async function readAllPraiseLinks(): Promise<Record<string, PraiseLink>> {
  if (!adminDb) return {};
  const snap = await adminDb.collection('praiseLinks').get();
  const out: Record<string, PraiseLink> = {};
  snap.forEach((doc) => {
    out[doc.id] = doc.data() as PraiseLink;
  });
  return out;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);

/** praiseLinks/{videoId} 저장 (관리자 API에서만). 모두 비우면 문서를 지움 */
export async function writePraiseLink(videoId: string, input: Record<string, unknown>): Promise<PraiseLink> {
  if (!adminDb) throw new Error('Firebase Admin이 초기화되지 않았습니다.');
  if (!VIDEO_ID.test(videoId)) throw new Error('영상 ID가 올바르지 않습니다.');
  const link: PraiseLink = {
    trackId: clean(input.trackId, 100),
    albumId: clean(input.albumId, 100),
    sheetId: clean(input.sheetId, 100),
    lyricsKo: clean(input.lyricsKo, 20000),
    lyricsEn: clean(input.lyricsEn, 20000),
  };
  const data = Object.fromEntries(Object.entries(link).filter(([, v]) => v !== undefined)) as PraiseLink;
  const ref = adminDb.collection('praiseLinks').doc(videoId);
  if (Object.keys(data).length === 0) {
    await ref.delete();
    return {};
  }
  await ref.set({ ...data, updatedAt: Date.now() });
  return data;
}

async function readLink(videoId: string): Promise<PraiseLink> {
  if (!adminDb) return {};
  const snap = await adminDb.collection('praiseLinks').doc(videoId).get();
  return (snap.data() as PraiseLink | undefined) ?? {};
}

async function readTrack(albumId: string, trackId: string) {
  if (!adminDb) return undefined;
  const snap = await adminDb.collection('music').doc(albumId).get();
  const album = snap.data() as MusicAlbum | undefined;
  const track = album?.tracks?.find((t) => t.id === trackId);
  if (!album || !track) return undefined;
  return { album, track };
}

async function readSheet(videoId: string, sheetId?: string) {
  if (!adminDb) return undefined;
  const col = adminDb.collection('sheets');
  const doc = sheetId ? await col.doc(sheetId).get() : (await col.where('youtubeId', '==', videoId).limit(1).get()).docs[0];
  const d = doc?.exists ? doc.data() : undefined;
  if (!doc || !d) return undefined;
  // 악보 파일 주소는 넘기지 않음 (프리미엄 잠금은 악보 상세 페이지가 맡음)
  return { id: doc.id, title: String(d.title ?? '').normalize('NFC'), key: d.key ? String(d.key) : undefined, isPremiumOnly: Boolean(d.isPremiumOnly) };
}

async function loadExtras(videoId: string): Promise<PraiseSongExtras> {
  if (!VIDEO_ID.test(videoId)) return { lyrics: [] };
  const [link, songs] = await Promise.all([readLink(videoId).catch((): PraiseLink => ({})), fetch3s3kSongs()]);
  const s3 = songs.get(videoId);
  const [trackHit, sheet] = await Promise.all([
    link.albumId && link.trackId ? readTrack(link.albumId, link.trackId).catch(() => undefined) : Promise.resolve(undefined),
    readSheet(videoId, link.sheetId).catch(() => undefined),
  ]);

  const trackLyrics = (lang: 'ko' | 'en') => trackHit?.track.versions?.find((v) => v.lang === lang)?.lyrics?.trim() || undefined;
  const lyrics: PraiseSongExtras['lyrics'] = [];
  const koManual = link.lyricsKo;
  const ko3s = s3?.lyrics?.trim();
  const koTrack = trackLyrics('ko');
  if (koManual) lyrics.push({ lang: 'ko', text: koManual, source: 'manual' });
  else if (ko3s) lyrics.push({ lang: 'ko', text: ko3s, source: '3s3k' });
  else if (koTrack) lyrics.push({ lang: 'ko', text: koTrack, source: 'track' });
  const enTrack = trackLyrics('en');
  if (link.lyricsEn) lyrics.push({ lang: 'en', text: link.lyricsEn, source: 'manual' });
  else if (enTrack) lyrics.push({ lang: 'en', text: enTrack, source: 'track' });

  return {
    lyrics,
    intro: s3?.intro?.trim() || undefined,
    track: trackHit
      ? {
          id: trackHit.track.id,
          albumId: link.albumId as string,
          title: (trackHit.track.versions?.find((v) => v.lang === 'ko')?.title || trackHit.track.title).normalize('NFC'),
          albumTitle: trackHit.album.title.normalize('NFC'),
          coverUrl: trackHit.album.coverUrl || undefined,
          duration: trackHit.track.duration || undefined,
        }
      : undefined,
    sheet,
  };
}

/** 곡 페이지용 자료 (15분 캐시, 관리자 저장·새로고침 때 바로 갱신) */
export function getPraiseSongExtras(videoId: string): Promise<PraiseSongExtras> {
  return unstable_cache(() => loadExtras(videoId), ['praise-song-extras', videoId], {
    revalidate: REVALIDATE,
    tags: [PRAISE_FEED_TAG],
  })();
}
