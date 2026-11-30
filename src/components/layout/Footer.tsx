"use client";

import React from 'react';
import { Link } from '@/i18n/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ExternalLink, Youtube, Heart } from 'lucide-react';
import BandMark from '@/components/layout/BandMark';
import Wordmark from '@/components/layout/Wordmark';

const MINISTRIES = [
  { href: 'https://www.ibigmission.org', name: 'ministryMission', desc: 'ministryMissionDesc' },
  { href: 'https://3s3k.org', name: 'ministry3s3k', desc: 'ministry3s3kDesc' },
  { href: 'https://guatemission.org', name: 'ministryGuate', desc: 'ministryGuateDesc' },
  { href: 'https://giljabi.com', name: 'ministryGiljabi', desc: 'ministryGiljabiDesc' },
  { href: 'https://ibigmedia.com/ko/print/church/?utm_source=ibigband&utm_medium=footer&utm_campaign=print', name: 'ministryPrint', desc: 'ministryPrintDesc' },
] as const;

export default function Footer() {
  const t = useTranslations('footer');
  const tNav = useTranslations('nav');
  const locale = useLocale();
  return (
    <footer className="bg-[#121110] text-white/75 py-10 md:py-24 px-5 md:px-6 border-t border-black/10">
      <div className="max-w-7xl mx-auto flex flex-col md:grid md:grid-cols-4 gap-6 md:gap-12">
        <div className="border-b border-white/10 md:border-0 pb-6 md:pb-0">
          <div className="flex items-center gap-3 text-white mb-4 md:mb-8">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-white/10 rounded-xl flex items-center justify-center overflow-hidden">
              <BandMark className="w-8 h-8 md:w-10 md:h-10" />
            </div>
            <Wordmark className="text-[22px] md:text-[28px]" />
          </div>
          <p className="text-[13px] md:text-base leading-relaxed font-normal mb-4 md:mb-0">{t('tagline')}</p>
        </div>
        <div className="grid grid-cols-3 gap-2 md:contents">
          <div className="pt-2 md:pt-0 shrink-0">
            <h5 className="text-white text-[12px] md:text-sm font-bold mb-3 md:mb-8 uppercase tracking-tighter md:tracking-[0.2em] whitespace-nowrap">{t('navHeading')}</h5>
            <ul className="text-[12px] md:text-base space-y-2 md:space-y-5 font-normal tracking-tighter md:tracking-normal">
              <li><Link href="/about" className="hover:text-t-gold transition-colors whitespace-nowrap">{tNav('about')}</Link></li>
              <li><Link href="/archive" className="hover:text-t-gold transition-colors whitespace-nowrap">{t('musicAndSheets')}</Link></li>
              <li><Link href="/blog" className="hover:text-t-gold transition-colors whitespace-nowrap">{t('archiveBlog')}</Link></li>
              <li><Link href="/setlist" className="hover:text-t-gold transition-colors whitespace-nowrap">{t('setlistMaker')}</Link></li>
            </ul>
          </div>
          <div className="pt-2 md:pt-0 shrink-0">
            <h5 className="text-white text-[12px] md:text-sm font-bold mb-3 md:mb-8 uppercase tracking-tighter md:tracking-[0.2em] whitespace-nowrap">{t('supportHeading')}</h5>
            <ul className="text-[12px] md:text-base space-y-2 md:space-y-5 font-normal tracking-tighter md:tracking-normal">
              <li><Link href="/contact" className="hover:text-white transition-colors whitespace-nowrap">{t('partnership')}</Link></li>
              <li className="whitespace-nowrap">{t('privacy')}</li>
              <li><Link href="/contact" className="hover:text-white transition-colors whitespace-nowrap">{t('support')}</Link></li>
            </ul>
          </div>
          <div className="pt-2 md:pt-0 shrink-0">
            <h5 className="text-white text-[12px] md:text-sm font-bold mb-3 md:mb-8 uppercase tracking-tighter md:tracking-[0.2em] whitespace-nowrap">{t('globalHeading')}</h5>
            <div className="flex gap-2 flex-wrap">
              <a href="https://www.youtube.com/@IBIG-band" target="_blank" rel="noopener" aria-label="YouTube" className="w-8 h-8 md:w-12 md:h-12 rounded-full bg-white/5 flex items-center justify-center hover:bg-[#E8481C] hover:text-[#121110] transition-all"><Youtube size={16} className="md:w-6 md:h-6" /></a>
              <a href="https://www.ibigmission.org/partnership" target="_blank" rel="noopener" aria-label="후원 · Support" className="w-8 h-8 md:w-12 md:h-12 rounded-full bg-white/5 flex items-center justify-center hover:bg-[#E8481C] hover:text-[#121110] transition-all"><Heart size={16} className="md:w-6 md:h-6" /></a>
            </div>
          </div>
        </div>
      </div>
      <nav aria-labelledby="footer-ministries" className="max-w-7xl mx-auto mt-10 md:mt-16 pt-6 md:pt-10 border-t border-white/10">
        <h5 id="footer-ministries" className="text-white text-[12px] md:text-sm font-bold mb-4 md:mb-6 uppercase tracking-tighter md:tracking-[0.2em]">{t('ministriesHeading')}</h5>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 md:gap-3">
          {MINISTRIES.map((m) => (
            <li key={m.href}>
              <a href={locale === 'en' ? m.href.replace('/ko/print/', '/print/') : m.href} target="_blank" rel="noopener" className="group block h-full rounded-[18px] border border-white/10 p-4 md:p-5 transition-colors hover:border-white/40">
                <span className="flex items-center justify-between gap-2 text-white text-[15px] md:text-base font-bold">
                  {t(m.name)}
                  <ExternalLink size={14} aria-hidden="true" className="shrink-0 transition-colors group-hover:text-t-gold" />
                  <span className="sr-only">({t('ministryNewTab')})</span>
                </span>
                <span className="mt-1 block text-[13px] md:text-sm leading-relaxed">{t(m.desc)}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="max-w-7xl mx-auto mt-8 md:mt-12 pt-6 md:pt-10 border-t border-white/5 flex flex-col-reverse md:flex-row justify-between gap-4 md:gap-6 text-[12px] md:text-xs uppercase tracking-widest font-bold text-center md:text-left">
        <span className="opacity-70">&copy; {new Date().getFullYear()} IBIG band. {t('builtWith')}</span>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-8 items-center justify-center md:justify-end">
          <span className="text-t-gold">{t('pwa')}</span>
          <span>{t('hq')}</span>
        </div>
      </div>
    </footer>
  );
}
