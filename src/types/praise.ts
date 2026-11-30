// 유튜브 찬양 재생목록에서 읽어 온 찬양 한 곡
export type PraiseVideo = {
  videoId: string;
  /** 유튜브 원래 제목 */
  title: string;
  /** 제목 첫 칸: 곡 이름 (예: 기다림) */
  name: string;
  /** 말씀이 아닌 둘째 칸 (예: ADVENT) */
  subtitle?: string;
  /** 성경 구절 칸 (예: 요한계시록 22:20) */
  scripture?: string;
  /** 나머지 칸 (예: 대림절 찬양) */
  tags: string[];
  /** 유튜브 공개 시각 (ISO) */
  publishedAt: string;
  thumbnailUrl: string;
  /** 연주곡 재생목록에서만 온 곡: 홈 '지난 찬양' 줄에서는 빠짐 */
  instrumental?: boolean;
};

// Firestore settings/praiseHero — 관리자가 히어로 곡을 고정하거나 숨길 때 씀
export type PraiseHeroSettings = {
  pinnedVideoId: string | null;
  hiddenVideoIds: string[];
  updatedAt?: number;
};

// Firestore praiseLinks/{유튜브 영상 ID} — 자동으로 못 잇는 것만 관리자가 저장 (2026-11-30 승인)
// 가사는 3s3k.org(같은 영상 ID)에서, 악보는 sheets.youtubeId로 자동 연결. 여기 값이 있으면 이쪽이 먼저.
export type PraiseLink = {
  trackId?: string;
  albumId?: string;
  sheetId?: string;
  lyricsKo?: string;
  lyricsEn?: string;
  updatedAt?: number;
};

// 곡 페이지에 보여 줄 연결 자료 (서버에서 모아 화면으로 넘김)
export type PraiseSongExtras = {
  lyrics: { lang: 'ko' | 'en'; text: string; source: 'manual' | '3s3k' | 'track' }[];
  intro?: string;
  track?: { id: string; albumId: string; title: string; albumTitle: string; coverUrl?: string; duration?: string };
  sheet?: { id: string; title: string; key?: string; isPremiumOnly?: boolean };
};
