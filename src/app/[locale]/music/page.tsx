import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import MusicLibrary from '@/components/music/MusicLibrary';
import { getMusicAlbumsServer } from '@/lib/firebase/serverData';

// 음악: 서버에서 음반 목록을 미리 읽어 처음 열 때부터 그립니다(1분마다 새로 읽음). 재생은 전역 음악 플레이어.
export const revalidate = 60;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return locale === 'en'
    ? { title: 'Music | IBIG band', description: 'Listen to albums and singles from IBIG band, with lyrics in Korean, English and Spanish.' }
    : { title: '음악 | IBIG band', description: 'IBIG band의 음반과 싱글을 들어 보세요. 한국어·영어·스페인어 찬양과 가사를 함께 제공합니다.' };
}

export default async function MusicPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const albums = await getMusicAlbumsServer();
  return <MusicLibrary initialAlbums={albums} />;
}
