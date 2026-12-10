import type { MusicAlbum, Track } from '@/types/music';

// 음악 페이지 '곡' 목록: 모든 음반의 곡을 한 줄로 모읍니다(최근 음반 먼저).
// 같은 음원 파일이 여러 음반에 들어 있으면 한 번만 보여 줍니다.
export type LibraryTrack = {
  track: Track;
  album: MusicAlbum;
  /** 화면에 보일 곡 이름(한국어 버전 이름을 먼저) */
  name: string;
  langs: ('ko' | 'en' | 'es')[];
  /** 검색용: 곡 이름·음반 이름·가사(띄어쓰기 없이 소문자) */
  key: string;
};

const squash = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, '');

export function trackName(track: Track): string {
  const ko = track.versions.find((v) => v.lang === 'ko')?.title;
  return (ko || track.title || track.versions[0]?.title || '').normalize('NFC').trim();
}

export function buildLibrary(albums: MusicAlbum[]): LibraryTrack[] {
  const seen = new Set<string>();
  const out: LibraryTrack[] = [];
  const sorted = [...albums].sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime());
  for (const album of sorted) {
    for (const track of album.tracks ?? []) {
      if (!track.versions?.length) continue;
      const fileKey = track.versions[0].audioUrl || track.id;
      if (seen.has(fileKey)) continue;
      seen.add(fileKey);
      const name = trackName(track);
      out.push({
        track,
        album,
        name,
        langs: [...new Set(track.versions.map((v) => v.lang))],
        key: squash([name, track.title, album.title, ...track.versions.map((v) => `${v.title} ${v.lyrics ?? ''}`)].join(' ')),
      });
    }
  }
  return out;
}

export function searchLibrary(items: LibraryTrack[], query: string): LibraryTrack[] {
  const q = squash(query);
  if (!q) return items;
  // 곡 이름에 들어 있는 곡을 먼저, 그다음 가사·음반 이름에만 들어 있는 곡
  const byName = items.filter((it) => squash(it.name).includes(q));
  const rest = items.filter((it) => !byName.includes(it) && it.key.includes(q));
  return [...byName, ...rest];
}
