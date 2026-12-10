'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Play, Pause, X, Languages, SkipBack, SkipForward, FileText, Shuffle, Repeat, Repeat1 } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';
import { Track, MusicAlbum } from '@/types/music';
import { getCollectionDocs } from '@/lib/firebase/firestore';
import { useTranslations } from 'next-intl';

const langNames = {
  ko: '한국어',
  en: 'English',
  es: 'Español'
};

function activeLanguage(track: Track, lang: 'ko' | 'en' | 'es'): 'ko' | 'en' | 'es' {
   if (track.versions.some(v => v.lang === lang)) return lang;
   return track.versions[0].lang as 'ko' | 'en' | 'es';
}

export default function GlobalMusicPlayer() {
  const t = useTranslations('music');
  const [showLyricsMobile, setShowLyricsMobile] = useState(false);
  const {
    albums,
    selectedAlbum,
    activeTrack,
    activeLang,
    isPlaying,
    progress,
    lyricsScale,
    setIsPlaying,
    setProgress,
    setActiveLang,
    setLyricsScale,
    openAlbumModal,
    closeAlbumModal,
    stopPlayback,
    setAlbums,
    queue,
    queueIndex,
    repeat,
    shuffle,
    setRepeat,
    toggleShuffle,
    playQueue,
    playNext,
    playPrev,
    handleEnded,
  } = useMusicStore();
  const [time, setTime] = useState({ cur: 0, dur: 0 });

  const audioRef = useRef<HTMLAudioElement>(null);

  // Global fetch for albums
  useEffect(() => {
    async function fetchAlbums() {
      if (albums.length > 0) return;
      try {
        const data = await getCollectionDocs<MusicAlbum>('music', []);
        data.sort((a, b) => new Date(b.releaseDate).getTime() - new Date(a.releaseDate).getTime());
        setAlbums(data); // Removed MOCK_ALBUMS fallback to avoid dependency missing
      } catch (e) {
        console.error("Failed to fetch music albums:", e);
      }
    }
    fetchAlbums();
  }, [albums.length, setAlbums]);

  let currentVersion = activeTrack?.versions.find(v => v.lang === activeLang);
  if (!currentVersion && activeTrack) {
    currentVersion = activeTrack.versions[0];
  }

  // Handle Play/Pause logic when state changes
  useEffect(() => {
    if (audioRef.current && currentVersion) {
      if (isPlaying) {
        audioRef.current.play().catch(e => { if (e?.name !== 'AbortError' && e?.name !== 'NotAllowedError') console.error("Play error:", e); });
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentVersion?.audioUrl]); // Must react to audioUrl changes

  // Auto-play when track changes (wait for duration/load handled by useEffect above)
  useEffect(() => {
    if (audioRef.current && currentVersion) {
      audioRef.current.load();
      if (isPlaying) {
        audioRef.current.play().catch(e => { if (e?.name !== 'AbortError' && e?.name !== 'NotAllowedError') console.error("Play error:", e); });
      }
    }
  }, [currentVersion]);

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const current = audioRef.current.currentTime;
    const dur = audioRef.current.duration;
    if (dur > 0) {
      setProgress((current / dur) * 100);
      setTime({ cur: current, dur });
    }
  };

  // 앨범 창의 곡 목록에서 고르면 그 앨범 순서대로 이어서 재생
  const handleTrackSelect = (track: Track) => {
    if (activeTrack?.id === track.id) {
       togglePlay();
       return;
    }
    const list = selectedAlbum?.tracks ?? [track];
    playQueue(list, Math.max(0, list.findIndex(tk => tk.id === track.id)));
  };

  const seekTo = (pct: number) => {
    const a = audioRef.current;
    if (!a || !(a.duration > 0)) return;
    a.currentTime = (pct / 100) * a.duration;
    setProgress(pct);
  };
  const fmt = (s: number) => (s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

  const renderLyrics = (lyrics?: string) => {
    if (!lyrics) return null;
    return lyrics.split('\n\n').map((paragraph, i) => (
      <p key={i} className="mb-4 lg:mb-6 text-[#2A2826]">
        {paragraph.split('\n').map((line, j) => (
          <span key={j} className="block">{line}</span>
        ))}
      </p>
    ));
  };

  const activeTrackAlbum = activeTrack ? albums.find(a => a.tracks.some(tk => tk.id === activeTrack.id)) : null;

  const hasNextTrack = queueIndex >= 0 && (queueIndex + 1 < queue.length || (repeat === 'all' && queue.length > 1));
  const playNextTrack = playNext;
  // 3초 넘게 들었으면 처음으로, 아니면 앞 곡으로 (음악 앱들과 같은 방식)
  const playPrevTrack = () => {
    if (audioRef.current && audioRef.current.currentTime > 3) { audioRef.current.currentTime = 0; return; }
    playPrev();
  };
  const cycleRepeat = () => setRepeat(repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off');

  // 휴대폰 잠금 화면·이어폰 버튼으로도 재생·이전·다음을 조작 (Media Session)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeTrack || !currentVersion) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({
      title: currentVersion.title.normalize('NFC'),
      artist: 'IBIG band',
      album: activeTrackAlbum?.title ?? '',
      artwork: activeTrackAlbum?.coverUrl ? [{ src: activeTrackAlbum.coverUrl, sizes: '512x512' }] : [],
    });
    ms.setActionHandler('play', () => setIsPlaying(true));
    ms.setActionHandler('pause', () => setIsPlaying(false));
    ms.setActionHandler('previoustrack', () => playPrevTrack());
    ms.setActionHandler('nexttrack', () => playNext());
    ms.setActionHandler('seekto', (d) => { if (audioRef.current && d.seekTime != null) audioRef.current.currentTime = d.seekTime; });
  }, [activeTrack?.id, currentVersion?.audioUrl, activeTrackAlbum?.id]);
  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  // Spacebar playback control
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input or textarea
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      // Only toggle if player modal is open
      if (e.code === 'Space' && selectedAlbum !== null) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, selectedAlbum]);


  return (
    <>
      <audio 
         ref={audioRef} 
         onTimeUpdate={handleTimeUpdate}
         onEnded={() => {
           if (handleEnded() === 'replay' && audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play().catch(() => {}); }
         }}
      >
        {currentVersion && <source src={currentVersion.audioUrl} />}
      </audio>

      
      {/* ALBUM MODAL OVERLAY */}
      {selectedAlbum && activeTrack && currentVersion && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center md:pt-16 pb-0 md:p-10 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300"
          onClick={closeAlbumModal}
        >
          <div 
            className="w-full h-full max-w-[1280px] bg-white md:rounded-[18px] relative overflow-hidden flex flex-col shadow-[0_20px_60px_rgba(0,0,0,0.15)] animate-in slide-in-from-bottom-10 md:slide-in-from-bottom-4 duration-500 transform-gpu"
            onClick={(e) => e.stopPropagation()}
          >
             {/* Close Modal Button */}
             <button 
               onClick={closeAlbumModal}
               className="absolute top-4 right-4 z-50 w-10 h-10 md:w-12 md:h-12 bg-white/80 backdrop-blur-md shadow-sm border border-[#E0DBD0] hover:bg-[#ECE7DC] text-[#121110] rounded-full flex justify-center items-center transition-all duration-300"
             >
               <X className="w-5 h-5" />
             </button>

             {/* Modal Content - Scrollable on mobile, flex-row on desktop */}
             <div className="flex flex-col lg:flex-row w-full h-full overflow-y-auto lg:overflow-hidden">
                
                {/* LEFT: Album Info and Tracks (Mobile: Stacked, Desktop: Split or single col) */}
                {/* Making it 2 columns on lg, 1 column on md */}
                <div className="lg:w-5/12 flex flex-col md:flex-row lg:flex-col bg-[#FFFDF9] border-b lg:border-b-0 lg:border-r border-[#E0DBD0] relative shrink-0 h-auto lg:h-full">
                   <div className="flex flex-col w-full h-full lg:overflow-y-auto hide-scrollbar">
                      
                      {/* Album Info Section */}
                      <div className="p-6 md:p-10 flex flex-col sm:flex-row lg:flex-col gap-6 lg:gap-8 items-start">
                         <div className="flex flex-col lg:flex-row gap-6 w-full items-center lg:items-end">
                            <div className="w-32 h-32 sm:w-40 sm:h-40 lg:w-40 lg:h-40 aspect-square rounded-[18px] overflow-hidden shadow-lg relative shrink-0 mx-auto sm:mx-0 group">
                               <Image src={selectedAlbum.coverUrl} alt={selectedAlbum.title} fill className="object-cover" sizes="(max-width: 768px) 128px, 160px" />
                               
                               {/* Waveform Overlay when playing */}
                               {isPlaying && (
                                 <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center gap-1.5 z-10 animate-in fade-in duration-300">
                                   <div className="w-1.5 h-6 bg-white/90 rounded-full animate-waveform-1"></div>
                                   <div className="w-1.5 h-10 bg-[#B3350F] rounded-full animate-waveform-2"></div>
                                   <div className="w-1.5 h-5 bg-white/90 rounded-full animate-waveform-3"></div>
                                   <div className="w-1.5 h-8 bg-[#B3350F] rounded-full animate-waveform-4"></div>
                                 </div>
                               )}
                            </div>
                            
                            {/* PC Only: Track Credits */}
                            <div className="hidden lg:flex flex-col flex-1 mb-2 bg-[#ECE7DC] border border-[#E0DBD0] p-4 rounded-2xl w-full">
                               <h4 className="font-bold text-[12px] text-t-soft uppercase tracking-widest border-b border-[#E0DBD0] pb-2 mb-2">Track Credits</h4>
                               {activeTrack.credits && Object.values(activeTrack.credits).some(v => v) ? (
                                 <div className="flex flex-col gap-1.5 text-xs">
                                   {activeTrack.credits.producer && <div className="flex justify-between gap-2"><span className="text-t-soft shrink-0">Producer</span><span className="text-right text-[#2A2826] truncate font-semibold">{activeTrack.credits.producer}</span></div>}
                                   {activeTrack.credits.composer && <div className="flex justify-between gap-2"><span className="text-t-soft shrink-0">Composer</span><span className="text-right text-[#2A2826] truncate font-semibold">{activeTrack.credits.composer}</span></div>}
                                   {activeTrack.credits.arranger && <div className="flex justify-between gap-2"><span className="text-t-soft shrink-0">Arranger</span><span className="text-right text-[#2A2826] truncate font-semibold">{activeTrack.credits.arranger}</span></div>}
                                 </div>
                               ) : (
                                 <span className="text-xs text-t-soft italic">No credits provided.</span>
                               )}
                            </div>
                         </div>
                         <div className="flex-1 text-center sm:text-left lg:text-left flex flex-col w-full">
                            <span className="text-t-copper text-[12px] font-bold uppercase tracking-widest block mb-2 border border-[#B3350F]/30 bg-[#B3350F]/5 px-3 py-1 rounded-full w-max mx-auto sm:mx-0">
                               {selectedAlbum.type}
                            </span>
                            <h2 className="text-2xl md:text-4xl lg:text-3xl font-handwriting text-[#121110] leading-tight mb-3">{selectedAlbum.title}</h2>
                            <p className="text-t-muted text-sm leading-relaxed line-clamp-3 md:line-clamp-none mb-4 lg:mb-0 lg:leading-loose">{selectedAlbum.description}</p>
                            
                            {/* Mobile Play/Pause & Language Controls */}
                            <div className="flex flex-col w-full lg:hidden mt-2 gap-4">
                               <div className="flex items-center gap-4">
                                  <button onClick={playPrevTrack} aria-label={t('playerPrev')} className="w-10 h-10 rounded-full bg-[#ECE7DC] text-t-muted flex items-center justify-center shrink-0"><SkipBack className="w-4 h-4 fill-current" /></button>
                                  <button 
                                    onClick={togglePlay}
                                    aria-label={isPlaying ? t('playerPause') : t('playerPlay')}
                                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#B3350F] text-white flex items-center justify-center active:scale-95 transition-all shadow-[0_4px_15px_rgba(196,140,94,0.4)] shrink-0"
                                  >
                                    {isPlaying ? <Pause className="w-6 h-6 sm:w-7 sm:h-7 fill-current" /> : <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-1" />}
                                  </button>
                                  <button onClick={() => { if (hasNextTrack) playNextTrack(); }} disabled={!hasNextTrack} aria-label={t('playerNext')} className="w-10 h-10 rounded-full bg-[#ECE7DC] text-t-muted disabled:opacity-40 flex items-center justify-center shrink-0"><SkipForward className="w-4 h-4 fill-current" /></button>
                                  
                                  <div className="flex flex-col min-w-0 flex-1 opacity-90">
                                     <span className="text-[12px] text-t-soft font-bold uppercase tracking-widest mb-1">Now Playing</span>
                                     <h3 className="font-handwriting text-xl sm:text-2xl text-[#121110] truncate">{currentVersion.title.normalize('NFC')}</h3>
                                  </div>
                               </div>

                               {activeTrack.versions.length > 1 && (
                                  <div className="flex bg-[#ECE7DC]/80 p-1 rounded-2xl w-fit">
                                    {activeTrack.versions.map((ver) => (
                                      <button
                                        key={ver.lang}
                                        onClick={() => { setActiveLang(ver.lang); setProgress(0); }}
                                        className={`px-3 py-1.5 rounded-xl text-[13px] font-bold transition-all ${
                                          activeLang === ver.lang ? 'bg-white text-t-copper shadow-sm' : 'text-t-muted'
                                        }`}
                                      >
                                         {langNames[ver.lang]}
                                      </button>
                                    ))}
                                  </div>
                               )}
                            </div>
                         </div>
                      </div>

                      {/* Tracklist Section */}
                      <div className="px-4 md:px-8 pb-6 flex-1">
                         <h3 className="text-xs font-bold text-t-soft uppercase tracking-widest px-2 mb-3">Tracklist</h3>
                         <div className="flex flex-col gap-1">
                            {selectedAlbum.tracks.map((track, i) => {
                              const isActive = activeTrack.id === track.id;
                              return (
                                <div 
                                  key={track.id} 
                                  onClick={() => handleTrackSelect(track)}
                                  className={`flex items-center gap-3 py-2 px-3 rounded-2xl cursor-pointer transition-all duration-300 ${
                                    isActive 
                                      ? 'bg-[#B3350F] text-white shadow-md transform scale-[1.02]' 
                                      : 'hover:bg-white text-[#2A2826] hover:shadow-sm border border-transparent hover:border-[#E0DBD0]'
                                  }`}
                                >
                                   <div className={`w-5 text-center font-bold text-sm ${isActive ? 'text-white' : 'text-t-soft'}`}>
                                     {isActive && isPlaying ? <Play className="w-4 h-4 mx-auto fill-current animate-pulse"/> : `${i+1}`}
                                   </div>
                                   <div className="flex-1 min-w-0">
                                      <p className={`font-handwriting font-normal text-lg md:text-xl leading-none truncate ${isActive ? 'text-white' : 'text-[#121110]'}`}>{track.title?.normalize('NFC') || track.title}</p>
                                      {track.versions.length > 1 && !isActive && (
                                         <p className="text-[12px] text-t-soft md:font-medium mt-1">{track.versions.length} versions</p>
                                      )}
                                   </div>
                                   <div className={`text-xs font-medium pl-2 ${isActive ? 'text-white/80' : 'text-t-soft'}`}>{track.duration}</div>
                                </div>
                              )
                            })}
                         </div>
                      </div>

                      {/* Mobile View Lyrics Button (Replaces Credits entirely) */}
                      <div className="px-6 md:px-8 pb-8 lg:hidden shrink-0">
                         <button 
                           onClick={() => setShowLyricsMobile(true)}
                           className="w-full py-4 bg-white hover:bg-[#ECE7DC] text-[#121110] font-bold rounded-2xl flex items-center justify-center gap-2 transition-colors border border-[#E0DBD0] shadow-sm"
                         >
                            <FileText className="w-5 h-5 text-t-copper"/> {t('playerViewLyrics')}
                         </button>
                      </div>

                   </div>
                </div>

                {/* RIGHT: Now Playing & Lyrics (Desktop Only) */}
                <div className="hidden lg:flex w-7/12 flex-col h-full relative overflow-hidden bg-white z-10">
                   <div className="absolute inset-0 z-0 opacity-[0.02] pointer-events-none">
                      <Image src={selectedAlbum.coverUrl} alt="bg" fill className="object-cover blur-[80px]" />
                   </div>
                   
                   {/* Now Playing Header (Sticky on mobile) */}
                   <div className="sticky top-0 z-30 px-6 py-5 md:px-10 md:py-8 lg:pr-24 bg-white/95 backdrop-blur-xl border-b border-[#E0DBD0] flex flex-col lg:flex-row justify-between lg:items-center gap-6 shadow-sm lg:shadow-none">
                      <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2">
                             <span className="text-t-copper font-bold tracking-widest text-xs uppercase">Now Playing</span>
                             <span className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-t-muted bg-[#ECE7DC]/80 px-2.5 py-1 rounded-md border border-[#E0DBD0]/60">
                                <kbd className="font-sans font-bold border border-[#E0DBD0] rounded shadow-[0_1px_0_rgba(0,0,0,0.1)] px-1.5 pb-[2px] bg-white text-[#2A2826] leading-none">Space</kbd>
                                {t('playerSpacebar')}
                             </span>
                          </div>
                         <h2 className="text-[#121110] text-2xl md:text-3xl lg:text-3xl leading-tight font-handwriting flex items-center lg:items-baseline flex-wrap gap-x-3 gap-y-1">
                            <span className="text-[#121110] truncate max-w-[300px] xl:max-w-[400px]" title={currentVersion.title.normalize('NFC')}>{currentVersion.title.normalize('NFC')}</span>
                         </h2>
                      </div>
                      
                      <div className="flex items-center gap-4 flex-wrap pb-2 md:pb-0">
                         {activeTrack.versions.length > 1 && (
                           <div className="flex bg-[#ECE7DC] p-1.5 rounded-2xl relative shadow-inner">
                             <div className="absolute inset-y-1.5 bg-white rounded-[10px] shadow-sm transition-all duration-300" style={{
                                width: `calc(100% / ${activeTrack.versions.length} - 12px)`,
                                left: `calc((100% / ${activeTrack.versions.length}) * ${activeTrack.versions.findIndex(v => v.lang === activeLang)} + 6px)`
                             }}></div>
                             {activeTrack.versions.map((ver) => (
                               <button
                                 key={ver.lang}
                                 onClick={() => {
                                   setActiveLang(ver.lang);
                                   setProgress(0);
                                 }}
                                 className={`relative z-10 px-4 py-2 flex items-center gap-2 rounded-[10px] text-xs font-bold transition-all duration-300 ${
                                   activeLang === ver.lang ? 'text-t-copper' : 'text-t-muted hover:text-[#121110]'
                                 }`}
                               >
                                  {activeLang === ver.lang && <Languages className="w-4 h-4"/>}
                                  {langNames[ver.lang]}
                               </button>
                             ))}
                           </div>
                         )}
                         
                         <div className="flex items-center gap-1 bg-[#ECE7DC] p-1 rounded-2xl border border-[#E0DBD0] ml-auto md:ml-2 hidden sm:flex">
                            <button onClick={() => setLyricsScale(Math.max(0.6, lyricsScale - 0.2))} className="w-8 h-8 flex items-center justify-center text-sm font-bold text-t-muted hover:text-[#121110] hover:bg-white rounded-[10px] transition-colors">A-</button>
                            <div className="w-px h-4 bg-slate-200"></div>
                            <button onClick={() => setLyricsScale(Math.min(2.0, lyricsScale + 0.2))} className="w-8 h-8 flex items-center justify-center text-sm font-bold text-t-muted hover:text-[#121110] hover:bg-white rounded-[10px] transition-colors">A+</button>
                         </div>

                         <button onClick={playPrevTrack} aria-label={t('playerPrev')} className="w-10 h-10 rounded-full bg-[#ECE7DC] text-t-muted hover:bg-[#B3350F] hover:text-white flex items-center justify-center transition-colors shrink-0">
                           <SkipBack className="w-4 h-4 fill-current" />
                         </button>
                         <button 
                           onClick={togglePlay}
                           aria-label={isPlaying ? t('playerPause') : t('playerPlay')}
                           className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-[#B3350F] text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#B3350F]/30 shrink-0"
                         >
                           {isPlaying ? <Pause className="w-6 h-6 md:w-7 md:h-7 fill-current" /> : <Play className="w-6 h-6 md:w-7 md:h-7 fill-current ml-1" />}
                         </button>
                         <button onClick={() => { if (hasNextTrack) playNextTrack(); }} disabled={!hasNextTrack} aria-label={t('playerNext')} className="w-10 h-10 rounded-full bg-[#ECE7DC] text-t-muted hover:bg-[#B3350F] hover:text-white disabled:opacity-40 disabled:hover:bg-[#ECE7DC] disabled:hover:text-t-muted flex items-center justify-center transition-colors shrink-0">
                           <SkipForward className="w-4 h-4 fill-current" />
                         </button>
                      </div>
                   </div>
                   
                   <div className="relative z-30 w-full h-1 bg-[#ECE7DC]">
                      <div className="h-full bg-[#B3350F] transition-all duration-300 ease-linear rounded-r-full" style={{ width: `${progress}%` }}></div>
                   </div>

                   {/* Lyrics Text */}
                   <div className="relative z-10 flex-1 overflow-y-auto hide-scrollbar scroll-smooth p-10 lg:p-14 pb-32 mask-image-y min-h-[300px]">
                      <div 
                        className="text-[#121110] font-handwriting font-normal tracking-wide antialiased transition-all duration-300 transform-gpu"
                        style={{ 
                           fontSize: `calc(${1.0 * lyricsScale}rem + 0.8vw)`, 
                           lineHeight: 1.25
                        }}
                      >
                        {renderLyrics(currentVersion.lyrics)}
                      </div>
                   </div>
                </div>
             </div>
             
             {/* 📱 MOBILE LYRICS OVERLAY */}
             {showLyricsMobile && (
               <div 
                 className="fixed inset-0 z-[120] lg:hidden bg-black/60 backdrop-blur-sm flex items-end justify-center animate-in fade-in duration-300"
                 onClick={() => setShowLyricsMobile(false)}
               >
                 <div 
                   className="w-full h-[85vh] bg-[#FFFDF9] rounded-t-[32px] flex flex-col shadow-2xl animate-in slide-in-from-bottom-[100%] duration-300 transform-gpu"
                   onClick={e => e.stopPropagation()}
                 >
                    <div className="px-6 py-5 border-b border-[#E0DBD0] flex justify-between items-center bg-white/80 backdrop-blur-md rounded-t-[32px]">
                       <div>
                          <p className="text-[12px] font-bold text-t-copper tracking-widest uppercase mb-0.5">{t('playerLyricsLabel')}</p>
                          <h3 className="text-xl font-handwriting text-[#121110] leading-none">{currentVersion.title.normalize('NFC')}</h3>
                       </div>
                       <button onClick={() => setShowLyricsMobile(false)} className="w-10 h-10 rounded-full bg-[#ECE7DC] flex items-center justify-center text-[#2A2826] hover:bg-slate-200 transition-colors">
                          <X className="w-5 h-5"/>
                       </button>
                    </div>
                    

                    <div className="flex-1 overflow-y-auto hide-scrollbar p-6 md:p-8 pb-20 scroll-smooth">
                       <div className="text-[#121110] font-handwriting font-normal" style={{ fontSize: `calc(${1.2 * lyricsScale}rem + 1vw)`, lineHeight: 1.35 }}>
                          {renderLyrics(currentVersion.lyrics)}
                       </div>
                    </div>
                 </div>
               </div>
             )}
          </div>
        </div>
      )}

      {/* MINI PLAYER — 화면 아래에 늘 떠 있는 플레이어: 표지·곡 이름·앨범, 위치 막대, 섞기·이전·재생·다음·반복, 가사 */}
      {!selectedAlbum && activeTrack && currentVersion && activeTrackAlbum && (
         <div className="fixed bottom-0 left-0 right-0 z-[90] bg-[#FFFDF9]/95 backdrop-blur-xl border-t border-[#E0DBD0] shadow-[0_-10px_40px_rgba(0,0,0,0.08)] animate-in slide-in-from-bottom-full duration-500">
            <input
              type="range" min={0} max={100} step={0.1} value={progress}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label={t('playerSeek')}
              className="mini-seek absolute -top-[7px] left-0 right-0 w-full h-[14px] cursor-pointer bg-transparent"
              style={{ ['--p' as string]: `${progress}%` }}
            />
            <div className="max-w-[1400px] mx-auto px-3 md:px-8 py-2.5 md:py-3 flex items-center gap-3">
               <button
                 type="button"
                 className="flex items-center gap-3 flex-1 min-w-0 text-left group"
                 onClick={() => openAlbumModal(activeTrackAlbum, currentVersion.lang)}
                 aria-label={t('playerViewLyrics')}
               >
                  <span className="w-11 h-11 md:w-12 md:h-12 rounded-lg overflow-hidden relative shadow-sm shrink-0">
                     <Image src={activeTrackAlbum.coverUrl} alt="" fill className="object-cover" sizes="48px" />
                  </span>
                  <span className="flex flex-col min-w-0">
                     <span className="font-bold text-[15px] md:text-base text-[#121110] truncate group-hover:text-t-copper transition-colors">{currentVersion.title.normalize('NFC')}</span>
                     <span className="text-[13px] text-t-muted truncate">
                        IBIG band · {activeTrackAlbum.title.normalize('NFC')}
                        <span className="hidden md:inline"> · {fmt(time.cur)} / {fmt(time.dur)}</span>
                     </span>
                  </span>
               </button>

               <div className="flex items-center gap-1 md:gap-2 shrink-0">
                  <button onClick={toggleShuffle} aria-pressed={shuffle} aria-label={t('playerShuffle')} className={`hidden md:flex w-10 h-10 rounded-full items-center justify-center transition-colors ${shuffle ? 'text-t-copper bg-[#B3350F]/10' : 'text-t-muted hover:bg-[#ECE7DC]'}`}>
                    <Shuffle className="w-[18px] h-[18px]" />
                  </button>
                  <button onClick={playPrevTrack} aria-label={t('playerPrev')} className="w-10 h-10 rounded-full flex items-center justify-center text-[#2A2826] hover:bg-[#ECE7DC] transition-colors">
                    <SkipBack className="w-5 h-5 fill-current" />
                  </button>
                  <button onClick={togglePlay} aria-label={isPlaying ? t('playerPause') : t('playerPlay')} className="w-12 h-12 rounded-full bg-[#B3350F] text-white flex items-center justify-center hover:scale-105 transition-transform shadow-[0_4px_15px_rgba(179,53,15,0.3)]">
                    {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                  </button>
                  <button onClick={() => { if (hasNextTrack) playNextTrack(); }} disabled={!hasNextTrack} aria-label={t('playerNext')} className="w-10 h-10 rounded-full flex items-center justify-center text-[#2A2826] hover:bg-[#ECE7DC] disabled:opacity-35 disabled:hover:bg-transparent transition-colors">
                    <SkipForward className="w-5 h-5 fill-current" />
                  </button>
                  <button onClick={cycleRepeat} aria-label={t('playerRepeat')} title={t(repeat === 'one' ? 'repeatOne' : repeat === 'all' ? 'repeatAll' : 'repeatOff')} className={`hidden md:flex w-10 h-10 rounded-full items-center justify-center transition-colors ${repeat !== 'off' ? 'text-t-copper bg-[#B3350F]/10' : 'text-t-muted hover:bg-[#ECE7DC]'}`}>
                    {repeat === 'one' ? <Repeat1 className="w-[18px] h-[18px]" /> : <Repeat className="w-[18px] h-[18px]" />}
                  </button>
                  <button onClick={() => openAlbumModal(activeTrackAlbum, currentVersion.lang)} aria-label={t('playerViewLyrics')} className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center text-t-muted hover:bg-[#ECE7DC] transition-colors">
                    <FileText className="w-[18px] h-[18px]" />
                  </button>
                  <button onClick={stopPlayback} aria-label={t('playerClose')} className="w-9 h-9 rounded-full flex items-center justify-center text-t-soft hover:bg-[#ECE7DC] hover:text-[#121110] transition-colors">
                    <X className="w-[18px] h-[18px]" />
                  </button>
               </div>
            </div>
         </div>
      )}

      <style dangerouslySetInnerHTML={{__html:`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .mask-image-y {
          -webkit-mask-image: linear-gradient(to bottom, transparent, white 10%, white 90%, transparent);
          mask-image: linear-gradient(to bottom, transparent, white 10%, white 90%, transparent);
        }
        .mask-image-x {
          -webkit-mask-image: linear-gradient(to right, transparent, white 2%, white 98%, transparent);
          mask-image: linear-gradient(to right, transparent, white 2%, white 98%, transparent);
        }
        
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          display: flex;
          align-items: center;
          white-space: nowrap;
          animation: marquee 25s linear infinite;
          will-change: transform;
        }

        .animate-marquee:hover {
          animation-play-state: paused;
        }

        @keyframes waveform {
          0%, 100% { transform: scaleY(0.4); }
          50% { transform: scaleY(1.2); }
        }
        .animate-waveform-1 { animation: waveform 1.0s ease-in-out infinite; }
        .animate-waveform-2 { animation: waveform 1.1s ease-in-out infinite 0.2s; }
        .animate-waveform-3 { animation: waveform 0.9s ease-in-out infinite 0.4s; }
        .animate-waveform-4 { animation: waveform 1.2s ease-in-out infinite 0.1s; }
        .mini-seek { -webkit-appearance: none; appearance: none; }
        .mini-seek::-webkit-slider-runnable-track { height: 3px; background: linear-gradient(to right, #B3350F var(--p), #E0DBD0 var(--p)); }
        .mini-seek::-moz-range-track { height: 3px; background: #E0DBD0; }
        .mini-seek::-moz-range-progress { height: 3px; background: #B3350F; }
        .mini-seek::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; margin-top: -4.5px; border-radius: 50%; background: #B3350F; opacity: 0; transition: opacity .2s; }
        .mini-seek:hover::-webkit-slider-thumb, .mini-seek:focus-visible::-webkit-slider-thumb { opacity: 1; }
        .mini-seek::-moz-range-thumb { width: 12px; height: 12px; border: 0; border-radius: 50%; background: #B3350F; }
      `}} />
    </>
  );
}
