import { NextResponse } from 'next/server';
import { verifyAdmin, isErrorResponse } from '@/lib/api-auth';

// 관리자 영상 등록 화면의 '자동 채우기'용. 관리자만, 유튜브 주소만 받습니다(아무 주소나 대신 열어 주지 않게).
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);

export async function POST(req: Request) {
  try {
    const auth = await verifyAdmin(req);
    if (isErrorResponse(auth)) return auth;

    const { url } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'URL이 필요합니다.' }, { status: 400 });
    }

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return NextResponse.json({ error: '주소 형식이 올바르지 않습니다.' }, { status: 400 });
    }
    const idMatch = YOUTUBE_HOSTS.has(parsed.hostname)
      ? (parsed.hostname === 'youtu.be' ? parsed.pathname.slice(1) : parsed.searchParams.get('v') || parsed.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] || '')
      : '';
    if (!/^[A-Za-z0-9_-]{11}$/.test(idMatch)) {
      return NextResponse.json({ error: '유튜브 영상 주소만 사용할 수 있습니다.' }, { status: 400 });
    }

    // 영상 ID로 주소를 새로 만들어 엽니다(받은 주소를 그대로 열지 않음)
    const response = await fetch(`https://www.youtube.com/watch?v=${idMatch}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7'
      }
    });

    if (!response.ok) {
      throw new Error('페이지를 가져올 수 없습니다.');
    }

    const html = await response.text();

    const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i);
    const descMatch = html.match(/<meta property="og:description" content="([^"]+)"/i) || html.match(/<meta name="description" content="([^"]+)"/i);
    const imageMatch = html.match(/<meta property="og:image" content="([^"]+)"/i);

    const title = titleMatch ? titleMatch[1] : '';
    // YouTube specific: descriptions can be truncated or not available, but let's try
    let description = descMatch ? descMatch[1] : '';
    
    // Decoding HTML entities
    description = description.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    
    const image = imageMatch ? imageMatch[1] : '';

    return NextResponse.json({ title, description, image });

  } catch (error: any) {
    console.error("Video Meta Fetch Error:", error);
    return NextResponse.json({ error: error.message || 'Server Error' }, { status: 500 });
  }
}
