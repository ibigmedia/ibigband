import type { Metadata } from 'next';
import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FileText, ArrowRight, BookOpen } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import MeditationTabs from '@/components/layout/MeditationTabs';
import Shorts33 from '@/components/embed/Shorts33';
import { getBlogCardsServer } from '@/lib/firebase/serverData';

// 묵상 저널: 서버에서 글 목록을 미리 읽어 처음 열 때부터 그립니다(1분마다 새로 읽음).
export const revalidate = 60;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'blog' });
  return { title: 'IBIG band Journal', description: t('subtitle') };
}

export default async function BlogPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, blogs] = await Promise.all([getTranslations('blog'), getBlogCardsServer()]);

  return (
    <div className="flex-1 flex flex-col bg-[#F5F2EC]">
      {/* Header Section */}
      <section className="pt-16 pb-8 px-6 text-center border-b border-[#78716A]/10 bg-white">
        <h1 className="text-[32px] md:text-5xl font-handwriting mb-4 text-t-gold">IBIG band Journal</h1>
        <p className="text-t-muted text-lg font-normal italic max-w-2xl mx-auto">{t('subtitle')}</p>
        <MeditationTabs className="mt-8" />
      </section>

      {/* 아이빅 33 묵상 쇼츠 (3s3k.org에서 자동으로, 자료 없으면 안 보임) */}
      <section className="pt-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <Shorts33 point="#121110" ink="#121110" muted="#78716A" paper="#F5F2EC" tint="#ECE7DC" line="#E0DBD0" font="var(--font-handwriting)" kicker="IBIG 묵상 삼시세끼" heading={t('shortsHeading')} plain />
      </section>

      {/* Blog List Section */}
      <section className="pt-16 pb-32 px-6 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {blogs.map((blog) => (
            <Link
              key={blog.id}
              href={`/blog/${blog.id}`}
              className="bg-white rounded-2xl md:rounded-[18px] overflow-hidden shadow-sm border border-[#78716A]/5 hover:shadow-md md:hover:-translate-y-2 transition-all duration-300 flex flex-row md:flex-col group"
            >
              <div className="w-1/3 md:w-full aspect-[3/4] md:aspect-[4/3] relative overflow-hidden bg-[#ECE7DC] shrink-0">
                {blog.imageUrl ? (
                  <Image src={blog.imageUrl} alt="" fill className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-t-muted/30">
                    <FileText size={24} className="md:w-16 md:h-16" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/5 md:bg-black/10 transition-opacity opacity-0 group-hover:opacity-100" />
              </div>
              <div className="p-4 md:p-6 md:px-8 flex flex-col flex-1 justify-center bg-white">
                <div className="flex flex-wrap items-center gap-1.5 md:gap-2 mb-2 md:mb-4">
                  <span className="text-[12px] md:text-xs font-bold text-t-gold uppercase tracking-wider">{blog.category || 'Journal'}</span>
                  <div className="hidden md:flex gap-1.5 flex-wrap">
                    {blog.tags?.map((tag) => (
                      <span key={tag} className="text-xs text-t-muted bg-gray-100 px-2 py-1 rounded-sm">#{tag}</span>
                    ))}
                  </div>
                </div>
                <h2 className="font-bold text-[15px] md:text-2xl text-[#121110] leading-tight line-clamp-2 mb-2 md:mb-4 group-hover:text-t-gold transition-colors">{blog.title}</h2>
                <p className="text-[12px] md:text-base text-t-muted line-clamp-2 md:line-clamp-3 font-normal leading-relaxed mb-0 md:mb-6 flex-1">{blog.excerpt}</p>
                <div className="hidden md:flex items-center justify-end mt-auto pt-6 border-t border-[#78716A]/10">
                  <span className="text-[#121110] bg-[#F5F2EC] p-2 rounded-full group-hover:bg-[#E8481C]/20 transition-colors" aria-hidden="true">
                    <ArrowRight size={16} />
                  </span>
                </div>
              </div>
            </Link>
          ))}
          {blogs.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center py-32 text-t-muted">
              <BookOpen size={64} className="mb-6 opacity-20" />
              <p className="text-lg font-handwriting">{t('empty')}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
