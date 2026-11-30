import type { MetadataRoute } from 'next';
import { getPraiseVideos } from '@/lib/youtube/praiseFeed';

const SITE_URL = 'https://www.ibigband.com';

// 정적 경로 목록. /sheets/[id], /blog/[id] 등 동적 경로는
// 추후 Firestore에서 fetch해 확장 가능.
const STATIC_PATHS = [
  '',
  '/praise',
  '/about',
  '/contact',
  '/music',
  '/sheets',
  '/archive',
  '/seekers',
  '/blog',
  '/setlist',
  '/premium',
];

// 15분마다 새로 만듦: 유튜브 찬양 재생목록의 곡 페이지(/praise/[영상 ID])도 넣음
export const revalidate = 900;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const songs = await getPraiseVideos().catch(() => []);
  const entries: { path: string; lastModified: Date }[] = [
    ...STATIC_PATHS.map((path) => ({ path, lastModified: new Date() })),
    ...songs.map((v) => ({ path: `/praise/${v.videoId}`, lastModified: new Date(v.publishedAt || Date.now()) })),
  ];
  return entries.map(({ path, lastModified }) => {
    const koUrl = `${SITE_URL}${path || '/'}`;
    const enUrl = `${SITE_URL}/en${path}`;
    return {
      url: koUrl,
      lastModified,
      alternates: {
        languages: {
          ko: koUrl,
          en: enUrl,
          'x-default': koUrl,
        },
      },
    };
  });
}
