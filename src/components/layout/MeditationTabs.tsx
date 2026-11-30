'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';

// '묵상' 메뉴 안의 두 페이지(묵상 저널 · 신앙 질문)를 오가는 작은 탭
const TABS = [
  { href: '/blog', key: 'journal' },
  { href: '/seekers', key: 'seekers' },
] as const;

export default function MeditationTabs({ className = '' }: { className?: string }) {
  const t = useTranslations('meditation');
  const pathname = usePathname();
  return (
    <nav aria-label={t('tabsLabel')} className={`flex justify-center ${className}`}>
      <ul className="inline-flex gap-1 rounded-full bg-[#ECE7DC] p-1">
        {TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center min-h-[44px] px-5 rounded-full text-[15px] font-bold transition-colors ${active ? 'bg-[#121110] text-white' : 'text-t-muted hover:text-[#121110]'}`}
              >
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
