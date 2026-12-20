import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft, BookOpen, ExternalLink, FileText, ListMusic } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { getPraiseVideos } from '@/lib/youtube/praiseFeed';
import { getPraiseSongExtras } from '@/lib/praise/songData';
import { splitSheetKeys } from '@/lib/sheets/keys';
import { formatPraiseDate } from '@/lib/praise/formatDate';
import SongPlayer from '@/components/praise/SongPlayer';
import SongTrackButton from '@/components/praise/SongTrackButton';
import SongLyrics from '@/components/praise/SongLyrics';
import PraiseThumb from '@/components/home/PraiseThumb';

// 곡 페이지: 찬양 한 곡의 영상 · 곡 정보 · 가사 · 음원 · 악보를 한곳에 (리뉴얼 3단계).
// 곡 목록은 홈 히어로와 같은 유튜브 찬양 재생목록(숨긴 곡 제외). 15분마다 새로 읽음.
export const revalidate = 900;

type Props = { params: Promise<{ locale: string; videoId: string }> };

async function findVideo(videoId: string) {
  const videos = await getPraiseVideos();
  return { video: videos.find((v) => v.videoId === videoId), videos };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, videoId } = await params;
  const { video } = await findVideo(videoId);
  if (!video) return {};
  const t = await getTranslations({ locale, namespace: 'song' });
  const detail = [video.subtitle, video.scripture, ...video.tags].filter(Boolean).join(' · ');
  const path = `${locale === 'en' ? '/en' : ''}/praise/${videoId}`;
  return {
    title: `${video.name} | IBIG band`,
    description: t('metaDescription', { name: video.name, detail: detail || 'IBIG band' }),
    alternates: { canonical: path, languages: { ko: `/praise/${videoId}`, en: `/en/praise/${videoId}` } },
    openGraph: { title: `${video.name} | IBIG band`, images: [`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`], type: 'music.song' },
  };
}

export default async function SongPage({ params }: Props) {
  const { locale, videoId } = await params;
  setRequestLocale(locale);
  const { video, videos } = await findVideo(videoId);
  if (!video) notFound();
  const [t, extras] = await Promise.all([getTranslations('song'), getPraiseSongExtras(videoId)]);
  const sheetKeys = splitSheetKeys(extras.sheet?.key).join(', ');
  const date = formatPraiseDate(video.publishedAt, locale);
  const more = videos.filter((v) => v.videoId !== videoId && v.instrumental === video.instrumental).slice(0, 4);

  return (
    <div className="flex-1 bg-[#F5F2EC]">
      <section className="pt-24 md:pt-32 pb-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <Link href="/praise" className="inline-flex items-center gap-1.5 min-h-[44px] text-[15px] font-semibold text-t-muted hover:text-[#121110] mb-4">
          <ArrowLeft size={16} aria-hidden="true" /> {t('back')}
        </Link>
        <div className="grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-6 md:gap-10 items-center">
          <SongPlayer videoId={videoId} title={video.title} name={video.name} />
          <div>
            <p className="text-[13px] md:text-sm font-bold text-t-copper mb-2 md:mb-4">
              {video.instrumental ? t('instrumental') : t('worship')}
              {date && <span className="font-medium text-t-soft"> · {date}</span>}
            </p>
            <h1 className="text-[30px] sm:text-[38px] md:text-[46px] font-extrabold leading-[1.15] tracking-[-0.035em] text-[#121110] break-keep">{video.name}</h1>
            {video.subtitle && <p className="mt-2 md:mt-3 text-lg md:text-2xl font-bold text-t-muted tracking-tight">{video.subtitle}</p>}
            {video.scripture && (
              <p className="mt-3 md:mt-4 inline-flex items-center gap-2 text-[15px] md:text-base text-t-muted">
                <BookOpen size={18} className="text-t-copper shrink-0" aria-hidden="true" /> {video.scripture}
              </p>
            )}
            {video.tags.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {video.tags.map((tag) => (
                  <li key={tag} className="text-[13px] font-medium text-t-muted bg-[#ECE7DC] rounded-full px-3 py-1">{tag}</li>
                ))}
              </ul>
            )}
            <div className="mt-6 md:mt-8 flex flex-wrap gap-3">
              {extras.track && <SongTrackButton albumId={extras.track.albumId} trackId={extras.track.id} />}
              {extras.sheet && (
                <Link href={`/sheets/${extras.sheet.id}`} className="min-h-[48px] inline-flex items-center justify-center gap-2 border border-[#121110]/20 text-[#121110] hover:bg-[#121110]/5 px-6 rounded-full font-semibold text-[15px] transition-colors">
                  <FileText size={18} aria-hidden="true" /> {t('viewSheet')}
                </Link>
              )}
              <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noopener noreferrer" className="min-h-[48px] inline-flex items-center justify-center gap-2 text-[#B3350F] px-2 font-semibold text-[15px]">
                {t('youtube')} <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-14 grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-6 md:gap-10 items-start">
        <div className="bg-[#FFFDF9] border border-[#E0DBD0] rounded-ibig p-6 md:p-10">
          <h2 className="text-xl md:text-2xl font-extrabold text-[#121110] mb-5">{t('lyrics')}</h2>
          {extras.lyrics.length > 0 ? <SongLyrics lyrics={extras.lyrics} /> : <p className="text-t-muted">{t('lyricsEmpty')}</p>}
        </div>
        <aside className="flex flex-col gap-4">
          {extras.intro && (
            <div className="bg-[#FFFDF9] border border-[#E0DBD0] rounded-ibig p-6">
              <h2 className="text-lg font-extrabold text-[#121110] mb-2">{t('story')}</h2>
              <p className="text-[15px] text-t-muted leading-relaxed whitespace-pre-line">{extras.intro}</p>
            </div>
          )}
          {extras.track && (
            <div className="bg-[#FFFDF9] border border-[#E0DBD0] rounded-ibig p-6">
              <h2 className="text-lg font-extrabold text-[#121110] mb-1">{t('audio')}</h2>
              <p className="text-[15px] text-t-muted">{extras.track.title}{extras.track.duration && ` · ${extras.track.duration}`}</p>
              <p className="text-[13px] text-t-soft">{extras.track.albumTitle}</p>
            </div>
          )}
          {extras.sheet && (
            <div className="bg-[#FFFDF9] border border-[#E0DBD0] rounded-ibig p-6">
              <h2 className="text-lg font-extrabold text-[#121110] mb-1">{t('sheet')}</h2>
              <p className="text-[15px] text-t-muted mb-4">
                {extras.sheet.title}{sheetKeys && ` · ${sheetKeys} Key`}{extras.sheet.isPremiumOnly && ' · PREMIUM'}
              </p>
              <Link href={`/sheets/${extras.sheet.id}`} className="inline-flex items-center gap-1.5 min-h-[44px] font-bold text-[#B3350F]">
                {t('viewSheet')} →
              </Link>
            </div>
          )}
          <Link href="/setlist" className="group bg-[#FFFDF9] border border-[#E0DBD0] rounded-ibig p-6 flex items-start gap-4 hover:border-[#121110]/30 transition-colors">
            <span className="w-11 h-11 rounded-2xl bg-[#ECE7DC] flex items-center justify-center shrink-0" aria-hidden="true"><ListMusic size={20} className="text-[#121110]" /></span>
            <span>
              <span className="block text-lg font-extrabold text-[#121110] mb-1">{t('setlistTitle')}</span>
              <span className="block text-[15px] text-t-muted leading-relaxed">{t('setlistBody')}</span>
            </span>
          </Link>
        </aside>
      </section>

      {more.length > 0 && (
        <section aria-labelledby="song-more" className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-24 border-t border-[#E0DBD0] pt-10">
          <h2 id="song-more" className="text-xl md:text-2xl font-extrabold text-[#121110] mb-5">{video.instrumental ? t('moreInstrumental') : t('more')}</h2>
          <ul className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
            {more.map((v) => (
              <li key={v.videoId}>
                <Link href={`/praise/${v.videoId}`} className="group block">
                  <span className="relative block w-full aspect-video rounded-xl overflow-hidden bg-[#ECE7DC] border border-[#E0DBD0]">
                    <PraiseThumb videoId={v.videoId} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  </span>
                  <span className="mt-2 block font-bold text-[15px] text-[#121110] leading-snug line-clamp-1 group-hover:text-t-copper transition-colors">{v.name}</span>
                  {(v.scripture || v.subtitle) && <span className="block text-[13px] text-t-soft line-clamp-1">{v.scripture || v.subtitle}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
