import { NextResponse } from 'next/server';
import { corsHeaders, handlePreflight } from '@/lib/api/cors';
import { getPraiseVideos } from '@/lib/youtube/praiseFeed';

// 최신 찬양 목록 (홈 히어로와 같은 순서). ibigmission.org · giljabi.com에서도 불러 쓸 수 있습니다.
// 응답: { hero: PraiseVideo | null, videos: PraiseVideo[] }

export async function OPTIONS(request: Request) {
  return handlePreflight(request);
}

export async function GET(request: Request) {
  const origin = request.headers.get('origin');
  try {
    const videos = await getPraiseVideos();
    return NextResponse.json(
      { hero: videos[0] ?? null, videos },
      { headers: { ...corsHeaders(origin), 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600' } }
    );
  } catch (error) {
    console.error('최신 찬양 API 실패:', error);
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500, headers: corsHeaders(origin) });
  }
}
