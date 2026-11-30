import { setRequestLocale } from 'next-intl/server';
import PraiseHero from '@/components/home/PraiseHero';
import HomeSections from '@/components/home/HomeSections';
import { getPraiseVideos } from '@/lib/youtube/praiseFeed';

// 홈: 서버에서 유튜브 찬양 재생목록들을 읽어 맨 위에 최신 찬양 히어로를 그립니다(15분마다 새로 읽음).
// 재생목록이 없거나 읽지 못하면 기존 일러스트 소개 화면이 그대로 나옵니다.
export const revalidate = 900;

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const videos = await getPraiseVideos();

  return (
    <div className="flex-1 flex flex-col">
      {videos.length > 0 && <PraiseHero videos={videos} />}
      <HomeSections showIntro={videos.length === 0} />
    </div>
  );
}
