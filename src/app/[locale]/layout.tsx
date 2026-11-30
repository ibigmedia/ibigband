import type { Metadata } from "next";
import { Inter, Noto_Sans_KR } from "next/font/google";
import Script from "next/script";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import "../globals.css";
import Navigation from "@/components/layout/Navigation";
import Footer from "@/components/layout/Footer";
import { AuthProvider } from "@/lib/firebase/auth";
import GlobalMusicPlayer from "@/components/music/GlobalMusicPlayer";
import { routing } from "@/i18n/routing";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const notoKr = Noto_Sans_KR({
  variable: "--font-noto-kr",
  weight: ["400", "500", "700", "800"],
  preload: false,
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "IBIG band",
    description:
      locale === "en"
        ? "Worship songs from IBIG band, born from daily Scripture meditation: new songs, audio, sheet music, and tools for worship teams."
        : "말씀 묵상에서 태어난 IBIG band의 찬양. 새 찬양 영상과 음원, 악보, 찬양팀을 위한 셋리스트 도구를 만나 보세요.",
    metadataBase: new URL("https://www.ibigband.com"),
    alternates: {
      canonical: locale === routing.defaultLocale ? "/" : `/${locale}`,
      languages: {
        ko: "/",
        en: "/en",
        "x-default": "/",
      },
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  // 환경 변수 값에 줄바꿈/공백이 섞여 들어와도 GA4가 거부하지 않도록 정리
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  return (
    <html lang={locale} className="bg-[#121110]">
      <head>
        {/* Google Tag Manager */}
        <Script id="gtm-head" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-5FH84HDL');`}
        </Script>
        {/* Google Analytics 4 */}
        {gaId && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${gaId}');
              `}
            </Script>
          </>
        )}
      </head>
      <body className={`${inter.variable} ${notoKr.variable} antialiased font-sans bg-[#F5F2EC] text-[#121110] flex flex-col`}>
        {/* Google Tag Manager (noscript) */}
        <noscript>
          <iframe src="https://www.googletagmanager.com/ns.html?id=GTM-5FH84HDL"
            height="0" width="0" style={{display:'none',visibility:'hidden'}} />
        </noscript>
        <NextIntlClientProvider>
          <AuthProvider>
            <Navigation />
            <main className="pt-17 md:pt-20 flex flex-col bg-[#F5F2EC]">
              {children}
            </main>
            <GlobalMusicPlayer />
            <Footer />
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
