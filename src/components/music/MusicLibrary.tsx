"use client";

import React, { useState, useEffect } from 'react';
import { Play, Globe2, ChevronRight, Music } from 'lucide-react';
import Image from 'next/image';

import { MusicAlbum } from '@/types/music';
import { useMusicStore } from '@/store/useMusicStore';
import SongList from './SongList';
import { useTranslations } from 'next-intl';


type ViewTab = 'overview' | 'Album' | 'EP' | 'Single' | 'global';

// 음악 페이지 화면. 앨범 목록은 서버(page.tsx)가 미리 읽어 initialAlbums로 넘겨 주므로 처음부터 그려집니다.
// 전역 스토어가 비어 있으면 이 목록으로 채워, 전역 플레이어가 같은 자료를 다시 읽지 않게 합니다.
export default function MusicLibrary({ initialAlbums }: { initialAlbums: MusicAlbum[] }) {
  const t = useTranslations('music');
  const { albums: storeAlbums, selectedAlbum, openAlbumModal, setAlbums, playQueue } = useMusicStore();
  const albums = storeAlbums.length > 0 ? storeAlbums : initialAlbums;

  useEffect(() => {
    if (storeAlbums.length === 0 && initialAlbums.length > 0) setAlbums(initialAlbums);
  }, [storeAlbums.length, initialAlbums, setAlbums]);

  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const [globalLangFilter, setGlobalLangFilter] = useState<'All' | 'en' | 'es'>('All');

  // Handle auto-opening album from URL
  useEffect(() => {
    if (albums.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const albumId = params.get('albumId');
      if (albumId && !selectedAlbum) {
        const targetAlbum = albums.find(a => a.id === albumId);
        if (targetAlbum) {
          openAlbumModal(targetAlbum);
          // Optional: clear the URL so it doesn't re-trigger on refresh
          window.history.replaceState({}, '', '/music');
        }
      }
    }
  }, [albums, selectedAlbum, openAlbumModal]);

  // Data Filtering Helpers
  const getGlobalAlbums = () => {
     return albums.filter(album => 
        album.tracks.some(track => 
           track.versions.some(v => 
              (globalLangFilter === 'All' && v.lang !== 'ko') || v.lang === globalLangFilter
           )
        )
     );
  };

  // 앨범 카드: 카드 어디를 눌러도 앨범 창이 열리고, 표지 위 재생 버튼은 창을 열지 않고 바로 앨범을 처음부터 재생
  const renderAlbumCard = (album: MusicAlbum, defaultLang?: 'ko'|'en'|'es') => {
    const name = album.type === 'Single' && album.tracks?.[0]
      ? ((album.tracks[0].versions || []).find((v: {lang: string, title: string}) => v.lang === 'ko')?.title || album.tracks[0].title)
      : album.title;
    return (
    <div
      key={album.id}
      role="button"
      tabIndex={0}
      onClick={() => openAlbumModal(album, defaultLang)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAlbumModal(album, defaultLang); } }}
      aria-label={`${t('listenAlbum')}: ${name}`}
      className="group flex flex-col h-full cursor-pointer rounded-[18px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B3350F]/40"
    >
      <div className="w-full aspect-square rounded-[14px] overflow-hidden mb-3 relative shadow-[0_8px_30px_rgb(0,0,0,0.06)] bg-white border border-[#E0DBD0]">
        <Image 
          src={album.coverUrl} 
          alt={album.title} 
          fill 
          className="object-cover transition-transform duration-700 group-hover:scale-105" 
          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw" 
        />
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); playQueue(album.tracks, 0, defaultLang ? { lang: defaultLang } : undefined); }}
          aria-label={`${t('playAlbum')}: ${name}`}
          className="absolute right-2.5 bottom-2.5 w-11 h-11 md:w-12 md:h-12 rounded-full bg-[#B3350F] text-white flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.25)] opacity-100 md:opacity-0 md:translate-y-2 md:group-hover:opacity-100 md:group-hover:translate-y-0 focus-visible:opacity-100 transition-all duration-300"
        >
          <Play className="w-5 h-5 fill-current ml-0.5" />
        </button>
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start">
           <span className="text-[12px] font-bold uppercase tracking-widest bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-full text-[#121110] shadow-sm">
              {album.type}
           </span>
           {album.tracks.some(tr => tr.versions.length > 1) && (
              <span className="text-[12px] font-bold uppercase tracking-widest bg-[#B3350F]/90 backdrop-blur-md px-2.5 py-1 rounded-full text-white shadow-sm flex items-center gap-1">
                 <Globe2 className="w-3 h-3" /> Global
              </span>
           )}
        </div>
      </div>
      <h3 className="font-bold text-[15px] md:text-base text-[#121110] leading-tight mb-1 group-hover:text-t-copper transition-colors line-clamp-1">
         {name}
      </h3>
      <p className="text-t-muted text-[13px] md:text-sm leading-snug line-clamp-2">
        {album.type === 'Single' ? 'IBIG band' : `${album.tracks.length}${t('trackUnit')}`}{album.description ? ` · ${album.description}` : ''}
      </p>
    </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-[#121110] font-sans">
      
      {/* MAIN LAYOUT */}
      <main className="max-w-[1400px] mx-auto px-4 lg:px-8 pb-36 pt-8 md:pt-12 flex flex-col gap-10 lg:gap-14">
        
        {/* 곡 찾기 · 전체 듣기 · 최신 곡 목록 */}
        <SongList albums={albums} />

        {/* 음반 */}
        <header className="flex flex-col gap-4">
          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2 snap-x border-b border-[#E0DBD0]">
            {([
               { id: 'overview', label: t('tabOverview') },
               { id: 'Album', label: t('tabAlbum') },
               { id: 'EP', label: t('tabEP') },
               { id: 'Single', label: t('tabSingle') },
               { id: 'global', label: t('tabGlobal') },
            ] as const).map(tab => (
              <button 
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ViewTab)}
                className={`snap-start shrink-0 px-5 py-3 font-bold text-sm md:text-base border-b-2 transition-all duration-300 whitespace-nowrap ${
                  activeTab === tab.id 
                  ? 'border-[#B3350F] text-t-copper' 
                  : 'border-transparent text-t-soft hover:text-[#2A2826] hover:border-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        {/* --- DYNAMIC VIEWS BASED ON TAB --- */}
        
        {/* OVERVIEW VIEW */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-16">
             {/* Section: Albums */}
             {albums.some(a => a.type === 'Album') && (
                <section>
                   <div className="flex items-center justify-between mb-6">
                      <h2 className="text-2xl font-bold font-serif text-[#121110] tracking-tight">{t('sectionAlbums')} {t('descAlbums') && <span className="text-t-soft font-sans ml-2 block sm:inline text-lg font-medium">{t('descAlbums')}</span>}</h2>
                      <button onClick={() => setActiveTab('Album')} className="text-t-copper text-sm font-bold flex items-center hover:underline">
                         {t('more')} <ChevronRight className="w-4 h-4 ml-1" />
                      </button>
                   </div>
                   <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-4 md:gap-6">
                      {albums.filter(a => a.type === 'Album').slice(0, 7).map(a => renderAlbumCard(a))}
                   </div>
                </section>
             )}

             {/* Section: EPs */}
             {albums.some(a => a.type === 'EP') && (
                <section>
                   <div className="flex items-center justify-between mb-6">
                      <h2 className="text-2xl font-bold font-serif text-[#121110] tracking-tight">EP {t('descEP') && <span className="text-t-soft font-sans ml-2 block sm:inline text-lg font-medium">{t('descEP')}</span>}</h2>
                      <button onClick={() => setActiveTab('EP')} className="text-t-copper text-sm font-bold flex items-center hover:underline">
                         {t('more')} <ChevronRight className="w-4 h-4 ml-1" />
                      </button>
                   </div>
                   <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-4 md:gap-6">
                      {albums.filter(a => a.type === 'EP').slice(0, 7).map(a => renderAlbumCard(a))}
                   </div>
                </section>
             )}

             {/* Section: Singles */}
             {albums.some(a => a.type === 'Single') && (
                <section>
                   <div className="flex items-center justify-between mb-6">
                      <h2 className="text-2xl font-bold font-serif text-[#121110] tracking-tight">{t('sectionSingles')} {t('descSingles') && <span className="text-t-soft font-sans ml-2 block sm:inline text-lg font-medium">{t('descSingles')}</span>}</h2>
                      <button onClick={() => setActiveTab('Single')} className="text-t-copper text-sm font-bold flex items-center hover:underline">
                         {t('more')} <ChevronRight className="w-4 h-4 ml-1" />
                      </button>
                   </div>
                   <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-4 md:gap-6">
                      {albums.filter(a => a.type === 'Single').slice(0, 7).map(a => renderAlbumCard(a))}
                   </div>
                </section>
             )}
          </div>
        )}

        {/* ALBUMS / EP / SINGLES SPECIFIC VIEWS */}
        {['Album', 'EP', 'Single'].includes(activeTab) && (
          <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-5 md:gap-8 gap-y-10 animate-in fade-in duration-500">
             {albums.filter(a => a.type === activeTab).map(a => renderAlbumCard(a))}
             
             {albums.filter(a => a.type === activeTab).length === 0 && (
                <div className="col-span-full py-20 text-center text-t-soft">
                   <Music className="w-12 h-12 mx-auto mb-3 opacity-20" />
                   <p>{t('emptyType', { type: activeTab })}</p>
                </div>
             )}
          </div>
        )}

        {/* GLOBAL (MULTI-LANGUAGE) VIEW */}
        {activeTab === 'global' && (
          <div className="flex flex-col gap-8 animate-in fade-in duration-500">
             
             {/* Sub Filter for Global Tab */}
             <div className="flex gap-2 mb-2 border border-[#E0DBD0] bg-white p-1.5 rounded-full w-max shadow-sm">
                {(['All', 'en', 'es'] as const).map(lang => (
                   <button
                     key={lang}
                     onClick={() => setGlobalLangFilter(lang)}
                     className={`px-5 py-2 rounded-full text-xs md:text-sm font-bold transition-all duration-300 ${
                        globalLangFilter === lang 
                        ? 'bg-[#B3350F] text-white shadow-md' 
                        : 'text-t-muted hover:bg-[#ECE7DC] hover:text-[#121110]'
                     }`}
                   >
                     {lang === 'All' ? t('globalAll') : lang === 'en' ? t('globalEn') : t('globalEs')}
                   </button>
                ))}
             </div>

             <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-5 md:gap-8 gap-y-10">
                {getGlobalAlbums().map(album => 
                   // When filtering by a specific language, clicking the card will default to that language!
                   renderAlbumCard(album, globalLangFilter === 'All' ? undefined : globalLangFilter)
                )}

                {getGlobalAlbums().length === 0 && (
                   <div className="col-span-full py-20 text-center text-t-soft">
                      <Globe2 className="w-12 h-12 mx-auto mb-3 opacity-20" />
                      <p>{t('emptyGlobal')}</p>
                   </div>
                )}
             </div>
          </div>
        )}

      </main>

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
        @media (max-width: 768px) {
          .animate-marquee {
            animation: marquee 12s linear infinite;
          }
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
      `}} />
    </div>
  );
}
