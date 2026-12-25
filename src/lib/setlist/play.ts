// 연주 모드: 셋리스트 악보를 한 장씩 넘겨 보는 화면(/setlist/play)과 주고받는 값

export const PLAY_STORAGE_KEY = 'ibigband_play_songs';

export interface PlaySong {
  title: string;
  author?: string;
  /** 악보 파일 주소(PDF 또는 이미지). 없으면 목록에만 나온다 */
  fileUrl?: string;
  /** 한 PDF 안에 든 키 순서 ("D, E♭, E") — 사이트 악보만 있다 */
  keys?: string;
}

interface SetlistItemLike {
  title: string;
  author?: string;
  note?: string;
  type?: string;
  hasPdf?: boolean;
  fileUrl?: string;
}

/** 셋리스트 순서 그대로 연주 모드를 새 탭으로 연다. 악보가 하나도 없으면 false */
export function openPlayMode(items: SetlistItemLike[]): boolean {
  const songs: PlaySong[] = items.map((i) => ({
    title: i.title || '제목 없음',
    author: i.author,
    fileUrl: i.fileUrl && (i.type === 'sheet' || i.hasPdf) ? i.fileUrl : undefined,
    // 사이트 악보를 가져오면 메모가 "D, E♭, E Key" 꼴이다
    keys: i.note?.match(/^(.+) Key$/)?.[1],
  }));
  if (!songs.some((s) => s.fileUrl)) return false;
  localStorage.setItem(PLAY_STORAGE_KEY, JSON.stringify(songs));
  window.open('/setlist/play', '_blank');
  return true;
}
