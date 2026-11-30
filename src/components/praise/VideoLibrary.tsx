"use client";

// 찬양 페이지의 '다른 영상' 칸: 관리자가 영상 관리에서 등록한 영상(Firestore videos).
// 예전 /video 페이지의 목록을 그대로 옮겨 왔습니다.
import React, { useState, useEffect } from 'react';
import { collection, getDocs, query } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { Video as VideoType } from '@/types/video';
import VideoModal from '@/components/video/VideoModal';
import { Play, Video } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

export default function VideoLibrary() {
  const t = useTranslations('video');
  const [videos, setVideos] = useState<VideoType[]>([]);
  const [previewVideo, setPreviewVideo] = useState<VideoType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVideos = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'videos')));
        const fetchedVideos = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as VideoType));
        fetchedVideos.sort((a, b) => {
          const timeA = a.createdAt?.toMillis?.() || a.createdAt || 0;
          const timeB = b.createdAt?.toMillis?.() || b.createdAt || 0;
          return timeB - timeA;
        });
        setVideos(fetchedVideos);
      } catch (error) {
        console.error('Failed to fetch videos', error);
      } finally {
        setLoading(false);
      }
    };
    fetchVideos();
  }, []);

  if (loading) return <div className="text-center py-20 text-t-muted">{t('loading')}</div>;
  if (videos.length === 0) return <div className="py-20 text-center text-t-muted">{t('empty')}</div>;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 gap-y-10">
        {videos.map(video => (
          <button
            type="button"
            key={video.id}
            className="group text-left flex flex-col h-full bg-[#FFFDF9] rounded-ibig overflow-hidden border border-[#E0DBD0] hover:shadow-md transition-shadow"
            onClick={() => setPreviewVideo(video)}
          >
            <span className="block aspect-video relative overflow-hidden bg-[#ECE7DC] w-full">
              {video.thumbnailUrl ? (
                <Image src={video.thumbnailUrl} alt="" fill unoptimized sizes="(max-width: 640px) 100vw, 25vw" className="object-cover group-hover:scale-105 transition-transform duration-700" />
              ) : (
                <span className="w-full h-full flex items-center justify-center text-t-soft"><Video size={40} /></span>
              )}
              <span className="absolute bottom-3 left-3 w-10 h-10 bg-[#FFFDF9]/95 rounded-full flex items-center justify-center text-[#B3350F] shadow" aria-hidden="true">
                <Play size={16} fill="currentColor" className="ml-0.5" />
              </span>
            </span>
            <span className="p-5 flex flex-col flex-1">
              <span className="font-bold text-[17px] text-[#121110] mb-2 leading-snug group-hover:text-t-copper transition-colors line-clamp-2">{video.title}</span>
              <span className="text-sm text-t-muted line-clamp-2">{video.description}</span>
            </span>
          </button>
        ))}
      </div>
      {previewVideo && <VideoModal video={previewVideo} onClose={() => setPreviewVideo(null)} />}
    </>
  );
}
