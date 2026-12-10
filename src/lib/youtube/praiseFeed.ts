import 'server-only';
import { unstable_cache } from 'next/cache';
import { adminDb } from '@/lib/firebase/admin';
import type { PraiseHeroSettings, PraiseVideo } from '@/types/praise';

// 유튜브 공개 새 영상 목록(RSS)을 서버에서 읽어 홈 히어로에 씁니다. API 키가 필요 없습니다.
// 재생목록은 Vercel 환경값 YOUTUBE_PRAISE_PLAYLIST_ID로 정합니다. 여러 개면 쉼표로 이어 씁니다
// (ID 또는 재생목록 주소). 여러 재생목록을 합쳐 최근 공개한 곡부터 보여 줍니다.
// 연주곡 재생목록은 YOUTUBE_PRAISE_INSTRUMENTAL_PLAYLIST_ID에 따로 넣습니다: 히어로에는 나오지만
// 홈의 '지난 찬양' 줄에서는 빠집니다(노래 찬양 재생목록에도 들어 있는 곡은 노래 찬양으로 봅니다).
// 값이 없거나 읽기에 실패하면 빈 목록 → 홈은 기존 일러스트 화면을 보여 줍니다.

export const PRAISE_FEED_TAG = 'praise-feed';
const REVALIDATE_SECONDS = 900; // 15분
const SETTINGS_DOC = { collection: 'settings', id: 'praiseHero' } as const;

export type PraisePlaylist = { id: string; instrumental: boolean };

/** 환경값 한 줄에서 재생목록 ID들만 꺼냄 (쉼표로 여러 개, 주소를 통째로 넣어도 됨) */
function parsePlaylistIds(raw: string | undefined): string[] {
  const ids = (raw ?? '')
    .split(/[,\s]+/)
    .map((part) => {
      const fromUrl = part.match(/[?&]list=([A-Za-z0-9_-]+)/);
      return fromUrl ? fromUrl[1] : part.trim();
    })
    .filter((id) => /^[A-Za-z0-9_-]{10,64}$/.test(id));
  return [...new Set(ids)];
}

/** 연결된 재생목록들: 노래 찬양 먼저, 그다음 연주곡 */
export function getPraisePlaylists(): PraisePlaylist[] {
  const vocal = parsePlaylistIds(process.env.YOUTUBE_PRAISE_PLAYLIST_ID);
  const instrumental = parsePlaylistIds(process.env.YOUTUBE_PRAISE_INSTRUMENTAL_PLAYLIST_ID).filter((id) => !vocal.includes(id));
  return [...vocal.map((id) => ({ id, instrumental: false })), ...instrumental.map((id) => ({ id, instrumental: true }))];
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');
}

function pick(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  return m ? decodeEntities(m[1].trim()) : '';
}

// 성경 구절 칸 알아보기: "요한계시록 22:20", "단9:18", "롬8:18,요16:33", "삼상2:29–30"
const SCRIPTURE_RE = /\d+\s*:\s*\d+/;

/** "기다림 | ADVENT | 요한계시록 22:20 | 대림절 찬양" → 곡 이름 · 부제 · 말씀 · 분류 */
export function parsePraiseTitle(title: string): Pick<PraiseVideo, 'name' | 'subtitle' | 'scripture' | 'tags'> {
  const parts = title
    .normalize('NFC')
    .split('|')
    .map((p) => p.replace(/#shorts/gi, '').trim())
    .filter(Boolean);
  const [name = title.trim(), ...rest] = parts;
  let scripture: string | undefined;
  let subtitle: string | undefined;
  const tags: string[] = [];
  for (const part of rest) {
    if (!scripture && SCRIPTURE_RE.test(part)) scripture = part;
    else if (!subtitle && tags.length === 0 && !scripture) subtitle = part;
    else tags.push(part);
  }
  return { name, subtitle, scripture, tags };
}

/** 유튜브 RSS(XML) → 찬양 목록. 새 패키지 없이 필요한 칸만 읽습니다. */
export function parsePraiseFeed(xml: string): PraiseVideo[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
  const videos: PraiseVideo[] = [];
  for (const block of entries) {
    const videoId = pick(block, 'yt:videoId');
    const title = pick(block, 'title').normalize('NFC');
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || !title) continue;
    videos.push({
      videoId,
      title,
      ...parsePraiseTitle(title),
      publishedAt: pick(block, 'published'),
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    });
  }
  // 재생목록 순서와 상관없이 최근 공개한 곡이 먼저
  return videos.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

async function fetchPlaylist({ id: playlistId, instrumental }: PraisePlaylist): Promise<PraiseVideo[]> {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`, {
      next: { revalidate: REVALIDATE_SECONDS, tags: [PRAISE_FEED_TAG] },
    });
    if (!res.ok) {
      console.error('찬양 재생목록 읽기 실패:', playlistId, res.status);
      return [];
    }
    return parsePraiseFeed(await res.text()).map((v) => (instrumental ? { ...v, instrumental: true } : v));
  } catch (e) {
    console.error('찬양 재생목록 읽기 실패:', playlistId, e);
    return [];
  }
}

// 채널 '본편 업로드' 목록(쇼츠 제외, 최근 15편). 재생목록에 넣는 것을 잊어도 새 찬양이 바로 사이트에 오르게 합니다.
// 묵상·신앙 Q&A 같은 다른 본편은 빼고, 제목 끝 칸이 찬양·워십·리메이크인 영상만 씁니다.
// 예: "내가 죽어 | IF I DIE | 이사야 53:5 | 찬양", "토기장이 | THE POTTER | 이사야 64:8 | 어쿠스틱 워십"
const IBIG_CHANNEL_ID = 'UC6XS0YiwUkDLWfVxClMSNwQ';
const PRAISE_KIND_RE = /(찬양|워십|리메이크|worship|hymn|ccm)/i;
const NOT_PRAISE_RE = /(묵상|q\s*&\s*a|devotional)/i;

export function isPraiseUpload(title: string): boolean {
  const parts = title.normalize('NFC').split('|').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 3 || /#shorts/i.test(title)) return false;
  const kind = parts[parts.length - 1];
  return PRAISE_KIND_RE.test(kind) && !NOT_PRAISE_RE.test(kind);
}

async function fetchChannelUploads(): Promise<PraiseVideo[]> {
  const channelId = (process.env.YOUTUBE_PRAISE_CHANNEL_ID || IBIG_CHANNEL_ID).trim();
  if (!/^UC[A-Za-z0-9_-]{22}$/.test(channelId)) return [];
  const videos = await fetchPlaylist({ id: `UULF${channelId.slice(2)}`, instrumental: false });
  return videos.filter((v) => isPraiseUpload(v.title));
}

/** 여러 재생목록과 채널 본편 업로드를 합쳐 같은 곡은 한 번만(재생목록 쪽을 우선), 최근 공개한 곡부터 */
async function fetchFeed(playlists: PraisePlaylist[]): Promise<PraiseVideo[]> {
  const lists = await Promise.all([...playlists.map(fetchPlaylist), fetchChannelUploads()]);
  const byId = new Map<string, PraiseVideo>();
  for (const v of lists.flat()) if (!byId.has(v.videoId)) byId.set(v.videoId, v);
  return [...byId.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

const EMPTY_SETTINGS: PraiseHeroSettings = { pinnedVideoId: null, hiddenVideoIds: [] };

/** Firestore settings/praiseHero 읽기 (서버 전용, 관리자 SDK) */
export async function readPraiseSettings(): Promise<PraiseHeroSettings> {
  if (!adminDb) return EMPTY_SETTINGS;
  try {
    const snap = await adminDb.collection(SETTINGS_DOC.collection).doc(SETTINGS_DOC.id).get();
    const d = snap.data();
    if (!d) return EMPTY_SETTINGS;
    return {
      pinnedVideoId: typeof d.pinnedVideoId === 'string' ? d.pinnedVideoId : null,
      hiddenVideoIds: Array.isArray(d.hiddenVideoIds) ? d.hiddenVideoIds.filter((x: unknown) => typeof x === 'string') : [],
      updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : undefined,
    };
  } catch (e) {
    console.error('찬양 히어로 설정 읽기 실패:', e);
    return EMPTY_SETTINGS;
  }
}

/** Firestore settings/praiseHero 저장 (관리자 API에서만 부름) */
export async function writePraiseSettings(next: PraiseHeroSettings): Promise<void> {
  if (!adminDb) throw new Error('Firebase Admin이 초기화되지 않았습니다.');
  await adminDb.collection(SETTINGS_DOC.collection).doc(SETTINGS_DOC.id).set({
    pinnedVideoId: next.pinnedVideoId,
    hiddenVideoIds: next.hiddenVideoIds,
    updatedAt: Date.now(),
  });
}

const cachedSettings = unstable_cache(readPraiseSettings, ['praise-hero-settings'], {
  revalidate: REVALIDATE_SECONDS,
  tags: [PRAISE_FEED_TAG],
});

/** 재생목록 전체(숨김 포함, 최근순)와 설정 — 관리자 화면용 */
export async function getPraiseFeedWithSettings() {
  const playlists = getPraisePlaylists();
  const [videos, settings] = await Promise.all([fetchFeed(playlists), readPraiseSettings()]);
  return { playlists, videos, settings };
}

/** 홈에 보일 찬양 목록: 숨긴 곡 빼고, 고정한 곡을 맨 앞에. 첫 곡이 히어로. */
export async function getPraiseVideos(): Promise<PraiseVideo[]> {
  const playlists = getPraisePlaylists();
  const [videos, settings] = await Promise.all([fetchFeed(playlists), cachedSettings()]);
  const hidden = new Set(settings.hiddenVideoIds);
  const visible = videos.filter((v) => !hidden.has(v.videoId));
  const pinned = settings.pinnedVideoId ? visible.find((v) => v.videoId === settings.pinnedVideoId) : undefined;
  return pinned ? [pinned, ...visible.filter((v) => v !== pinned)] : visible;
}
