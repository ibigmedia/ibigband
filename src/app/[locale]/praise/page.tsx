import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Youtube } from 'lucide-react';
import IbigSection from '@/components/embed/IbigSection';
import PraiseHero from '@/components/home/PraiseHero';
import VideoLibrary from '@/components/praise/VideoLibrary';
import { getPraiseVideos } from '@/lib/youtube/praiseFeed';

// 찬양: ① 새 찬양(유튜브 찬양 재생목록, 노래 찬양 전체 + 연주곡) ② 찬양과 가사(3s3k.org 운영실 공개 자료)
// ③ 다른 영상(관리자가 등록한 영상, 예전 /video). 유튜브 목록은 15분마다 새로 읽습니다.
export const revalidate = 900;

const CHANNEL_URL = 'https://www.youtube.com/@IBIG-band';
const C = { point: '#121110', ink: '#121110', muted: '#78716A', paper: '#F5F2EC', tint: '#ECE7DC', line: '#E0DBD0', font: 'var(--font-handwriting)' };

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'praise' });
  return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function PraisePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('praise');
  const videos = await getPraiseVideos();

  return (
    <div className="flex-1 bg-[#F5F2EC]">
      <section className="pt-28 md:pt-36 pb-8 md:pb-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <p className="text-t-copper text-sm font-bold tracking-wide mb-3">{t('eyebrow')}</p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <h1 className="text-[32px] md:text-5xl font-extrabold tracking-[-0.04em] text-[#121110] mb-3">{t('title')}</h1>
            <p className="text-t-muted text-base md:text-lg max-w-2xl break-keep">{t('subtitle')}</p>
          </div>
          <a
            href={CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start md:self-auto min-h-[48px] inline-flex items-center gap-2 bg-[#B3350F] hover:bg-[#9A2D0C] text-white px-6 rounded-full font-bold text-[15px] transition-colors shrink-0"
          >
            <Youtube size={18} aria-hidden="true" /> {t('subscribe')}
          </a>
        </div>
      </section>

      {videos.length > 0 && <PraiseHero videos={videos} variant="page" />}

      <section aria-labelledby="praise-lyrics" className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto py-10 md:py-14 border-t border-[#E0DBD0]">
        <h2 id="praise-lyrics" className="text-2xl md:text-3xl font-extrabold text-[#121110] mb-2">{t('lyricsTitle')}</h2>
        <p className="text-t-muted mb-6 break-keep">{t('lyricsSubtitle')}</p>
        <div className="max-w-5xl">
          <IbigSection section="band-new" {...C} plain />
          <IbigSection section="band-songs" {...C} plain />
          <IbigSection section="band-storyboards" {...C} plain />
        </div>
      </section>

      <section id="videos" aria-labelledby="praise-videos" className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto py-10 md:py-14 pb-24 border-t border-[#E0DBD0] scroll-mt-24">
        <h2 id="praise-videos" className="text-2xl md:text-3xl font-extrabold text-[#121110] mb-2">{t('videosTitle')}</h2>
        <p className="text-t-muted mb-6 break-keep">{t('videosSubtitle')}</p>
        <VideoLibrary />
      </section>
    </div>
  );
}
