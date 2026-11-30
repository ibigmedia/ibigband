import { redirect } from '@/i18n/navigation';

// 영상은 '찬양' 페이지의 '다른 영상' 칸으로 옮겼습니다. 예전 주소로 오면 그쪽으로 보냅니다.
export default async function VideoPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: '/praise#videos', locale });
}
