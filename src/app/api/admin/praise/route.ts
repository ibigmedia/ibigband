import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { verifyAdmin, isErrorResponse } from '@/lib/api-auth';
import {
  PRAISE_FEED_TAG,
  getPraiseFeedWithSettings,
  readPraiseSettings,
  writePraiseSettings,
} from '@/lib/youtube/praiseFeed';
import { get3s3kLyricsIds, getTrackLyricsIds, readAllPraiseLinks, writePraiseLink } from '@/lib/praise/songData';

// 관리자 전용: 찬양 히어로 고정·숨김·지금 새로고침, 곡 페이지 연결(praiseLinks) 저장

function refreshNow() {
  revalidateTag(PRAISE_FEED_TAG, { expire: 0 });
  revalidatePath('/[locale]', 'page');
  revalidatePath('/[locale]/praise', 'page');
  revalidatePath('/[locale]/praise/[videoId]', 'page');
}

export async function GET(req: Request) {
  try {
    const auth = await verifyAdmin(req);
    if (isErrorResponse(auth)) return auth;
    const [feed, links, lyricsIds] = await Promise.all([getPraiseFeedWithSettings(), readAllPraiseLinks(), get3s3kLyricsIds()]);
    const trackLyricsIds = await getTrackLyricsIds(links);
    return NextResponse.json({ ...feed, links, lyricsIds, trackLyricsIds });
  } catch (error) {
    console.error('찬양 관리 조회 실패:', error);
    return NextResponse.json({ error: '조회에 실패했습니다.' }, { status: 500 });
  }
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export async function POST(req: Request) {
  try {
    const auth = await verifyAdmin(req);
    if (isErrorResponse(auth)) return auth;

    const body = (await req.json()) as { action?: string; videoId?: string; link?: Record<string, unknown> };
    const { action, videoId } = body;

    if (action === 'refresh') {
      refreshNow();
      return NextResponse.json({ ok: true });
    }

    if (!videoId || !VIDEO_ID.test(videoId)) {
      return NextResponse.json({ error: '영상 ID가 올바르지 않습니다.' }, { status: 400 });
    }

    if (action === 'link') {
      const link = await writePraiseLink(videoId, body.link ?? {});
      refreshNow();
      return NextResponse.json({ ok: true, link });
    }

    const settings = await readPraiseSettings();
    const hidden = new Set(settings.hiddenVideoIds);
    let pinnedVideoId = settings.pinnedVideoId;

    switch (action) {
      case 'pin':
        pinnedVideoId = videoId;
        hidden.delete(videoId);
        break;
      case 'unpin':
        if (pinnedVideoId === videoId) pinnedVideoId = null;
        break;
      case 'hide':
        hidden.add(videoId);
        if (pinnedVideoId === videoId) pinnedVideoId = null;
        break;
      case 'show':
        hidden.delete(videoId);
        break;
      default:
        return NextResponse.json({ error: '알 수 없는 작업입니다.' }, { status: 400 });
    }

    const next = { pinnedVideoId, hiddenVideoIds: [...hidden] };
    await writePraiseSettings(next);
    refreshNow();
    return NextResponse.json({ ok: true, settings: next });
  } catch (error) {
    console.error('찬양 관리 저장 실패:', error);
    return NextResponse.json({ error: '저장에 실패했습니다.' }, { status: 500 });
  }
}
