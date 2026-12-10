import { create } from 'zustand';
import { MusicAlbum, Track } from '@/types/music';

type Lang = 'ko' | 'en' | 'es';
export type RepeatMode = 'off' | 'all' | 'one';

// 재생 대기열: 곡 목록·앨범·검색 결과에서 고른 순서대로 이어서 틉니다(스포티파이·멜론처럼).
// 한 곡이 끝나면 다음 곡으로 넘어가고, 반복 설정에 따라 처음으로 돌아가거나 한 곡을 다시 틉니다.
interface MusicState {
  albums: MusicAlbum[];
  selectedAlbum: MusicAlbum | null;
  activeTrack: Track | null;
  activeLang: Lang;
  isPlaying: boolean;
  progress: number;
  lyricsScale: number;
  queue: Track[];
  queueIndex: number;
  repeat: RepeatMode;
  shuffle: boolean;

  setAlbums: (albums: MusicAlbum[]) => void;
  setSelectedAlbum: (album: MusicAlbum | null) => void;
  setActiveTrack: (track: Track | null) => void;
  setActiveLang: (lang: Lang) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  setProgress: (progress: number) => void;
  setLyricsScale: (scale: number) => void;
  setRepeat: (repeat: RepeatMode) => void;

  /** 곡 목록을 대기열로 삼아 startIndex 곡부터 재생. shuffle이면 고른 곡을 맨 앞에 두고 나머지를 섞음 */
  playQueue: (tracks: Track[], startIndex?: number, opts?: { shuffle?: boolean; lang?: Lang }) => void;
  playNext: () => void;
  playPrev: () => void;
  /** 곡이 끝났을 때: 반복 설정에 따라 다음 곡·처음·같은 곡. 더 틀 곡이 없으면 멈춤 */
  handleEnded: () => 'replay' | 'next' | 'stop';
  toggleShuffle: () => void;

  openAlbumModal: (album: MusicAlbum, defaultLang?: Lang) => void;
  closeAlbumModal: () => void;
  stopPlayback: () => void;
}

function langFor(track: Track, want: Lang): Lang {
  if (track.versions.some((v) => v.lang === want)) return want;
  return (track.versions[0]?.lang ?? 'ko') as Lang;
}

function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const useMusicStore = create<MusicState>((set, get) => {
  const start = (track: Track, lang: Lang) =>
    set({ activeTrack: track, activeLang: langFor(track, lang), progress: 0, isPlaying: true });

  return {
    albums: [],
    selectedAlbum: null,
    activeTrack: null,
    activeLang: 'ko',
    isPlaying: false,
    progress: 0,
    lyricsScale: 0.8,
    queue: [],
    queueIndex: -1,
    repeat: 'off',
    shuffle: false,

    setAlbums: (albums) => set({ albums }),
    setSelectedAlbum: (album) => set({ selectedAlbum: album }),
    // 다른 곳(곡 페이지 등)에서 곡 하나만 고르면 대기열을 그 곡으로 맞춤
    setActiveTrack: (track) => {
      if (!track) return set({ activeTrack: null });
      const { queue } = get();
      const i = queue.findIndex((t) => t.id === track.id);
      set(i >= 0 ? { activeTrack: track, queueIndex: i } : { activeTrack: track, queue: [track], queueIndex: 0 });
    },
    setActiveLang: (lang) => set({ activeLang: lang }),
    setIsPlaying: (isPlaying) => set({ isPlaying }),
    setProgress: (progress) => set({ progress }),
    setLyricsScale: (scale) => set({ lyricsScale: scale }),
    setRepeat: (repeat) => set({ repeat }),

    playQueue: (tracks, startIndex = 0, opts) => {
      if (tracks.length === 0) return;
      const first = tracks[Math.min(Math.max(startIndex, 0), tracks.length - 1)];
      const order = opts?.shuffle ? [first, ...shuffled(tracks.filter((t) => t !== first))] : tracks;
      set({ queue: order, queueIndex: opts?.shuffle ? 0 : order.indexOf(first), shuffle: !!opts?.shuffle });
      start(first, opts?.lang ?? get().activeLang);
    },

    playNext: () => {
      const { queue, queueIndex, repeat, activeLang } = get();
      if (queue.length === 0) return;
      const i = queueIndex + 1 < queue.length ? queueIndex + 1 : repeat === 'all' ? 0 : -1;
      if (i < 0) return;
      set({ queueIndex: i });
      start(queue[i], activeLang);
    },

    playPrev: () => {
      const { queue, queueIndex, activeLang } = get();
      if (queue.length === 0) return;
      const i = queueIndex > 0 ? queueIndex - 1 : 0;
      set({ queueIndex: i });
      start(queue[i], activeLang);
    },

    handleEnded: () => {
      const { queue, queueIndex, repeat } = get();
      if (repeat === 'one') return 'replay';
      if (queueIndex + 1 < queue.length || (repeat === 'all' && queue.length > 0)) {
        get().playNext();
        return 'next';
      }
      set({ isPlaying: false, progress: 0 });
      return 'stop';
    },

    toggleShuffle: () => {
      const { queue, queueIndex, shuffle } = get();
      const current = queue[queueIndex];
      if (!current) return set({ shuffle: !shuffle });
      if (!shuffle) {
        const rest = shuffled(queue.filter((_, i) => i !== queueIndex));
        set({ shuffle: true, queue: [current, ...rest], queueIndex: 0 });
      } else {
        set({ shuffle: false });
      }
    },

    openAlbumModal: (album, defaultLang) => {
      const state = get();
      const isPlayingThisAlbum = state.activeTrack && album.tracks.some((t) => t.id === state.activeTrack?.id);
      set({ selectedAlbum: album });
      // 이 앨범의 곡을 듣고 있지 않으면 첫 곡부터 앨범 순서대로 재생
      if (!isPlayingThisAlbum && album.tracks.length > 0) {
        get().playQueue(album.tracks, 0, { lang: defaultLang ?? (album.tracks[0].versions[0]?.lang as Lang) });
      }
    },

    closeAlbumModal: () => set({ selectedAlbum: null }),

    stopPlayback: () => set({ isPlaying: false, progress: 0, activeTrack: null, queue: [], queueIndex: -1 }),
  };
});
