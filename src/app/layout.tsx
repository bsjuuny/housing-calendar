import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://bsjuuny2026.mycafe24.com/housingcalendar/";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // 공고 상세는 "단지명 청약 일정 (지역) | 주택 청약 캘린더" 로 나온다.
  title: { default: "주택 청약 캘린더 · 청약홈·LH 청약 일정 달력", template: "%s | 주택 청약 캘린더" },
  description: "청약홈과 LH 공고를 한눈에 보는 주택 청약 일정표. 아파트·오피스텔·무순위·민간임대 청약 접수일, 특별공급·1순위 일정을 달력으로 확인하세요.",
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: "주택 청약 캘린더",
    description: "청약홈과 LH 공고를 한눈에 보는 주택 청약 일정표",
    url: SITE_URL,
    siteName: "주택 청약 캘린더",
    locale: "ko_KR",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body className="min-h-full bg-page text-foreground">
        <main className="relative min-h-screen overflow-x-clip">
          {children}
          <footer className="py-6 text-center text-xs opacity-60">
            <a href="/privacy.html" className="underline">개인정보 처리방침</a>
          </footer>
        </main>
      </body>
    </html>
  );
}
