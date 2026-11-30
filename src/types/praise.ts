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
