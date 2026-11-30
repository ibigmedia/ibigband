'use client';

import { useTranslations } from 'next-intl';
import { Headphones } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';

// 곡 페이지 '음원 듣기': 사이트 전역 음악 플레이어(화면 아래 작은 플레이어)로 연결된 트랙을 틉니다.
// 앨범 목록은 GlobalMusicPlayer가 처음 열릴 때 불러 두므로, 거기서 같은 트랙을 찾아 씁니다.
export default function SongTrackButton({ albumId, trackId }: { albumId: string; trackId: string }) {
  const t = useTranslations('song');
  const albums = useMusicStore((s) => s.albums);
  const album = albums.find((a) => a.id === albumId);
  const track = album?.tracks.find((tr) => tr.id === trackId);

  const play = () => {
    if (!track) return;
    const lang = track.versions.some((v) => v.lang === 'ko') ? 'ko' : track.versions[0]?.lang;
    if (!lang) return;
    useMusicStore.setState({ activeTrack: track, activeLang: lang, progress: 0, isPlaying: true });
  };

  return (
    <button
      type="button"
      onClick={play}
      disabled={!track}
      className="min-h-[48px] inline-flex items-center justify-center gap-2 border border-[#121110]/20 text-[#121110] hover:bg-[#121110]/5 disabled:opacity-50 px-6 rounded-full font-semibold text-[15px] transition-colors"
    >
      <Headphones size={18} aria-hidden="true" /> {t('listenTrack')}
    </button>
  );
}
