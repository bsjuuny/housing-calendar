import fs from 'fs';
import path from 'path';
import Link from 'next/link';
import { CalendarDays, CheckCircle2, Database, Download } from 'lucide-react';
import Calendar from '@/components/calendar/Calendar';
import { getAllSubscriptions } from '@/lib/api';

export default async function IndexPage() {
  const subscriptions = await getAllSubscriptions();
  const hasCalendarFeed = fs.existsSync(path.join(process.cwd(), 'public', 'calendar.ics'));
  const today = new Date().toISOString().slice(0, 10);
  const activeCount = subscriptions.filter((event) => event.startDate <= today && today <= event.endDate).length;
  const upcomingCount = subscriptions.filter((event) => event.startDate > today).length;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pb-12 pt-5 sm:px-6 lg:px-8 lg:pt-10">
      <header className="rounded-lg border border-slate-200 bg-white px-5 py-5 shadow-sm sm:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              매일 갱신되는 청약 일정
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl lg:text-4xl">
                주택 청약 캘린더
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                청약홈과 LH 공고를 날짜별로 모아 보여줍니다. 관심 공고는 별표로 저장하고, 필요한 일정만 빠르게 확인하세요.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:min-w-[430px]">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-bold text-slate-500">전체 공고</p>
              <p className="mt-1 text-2xl font-black text-slate-950">{subscriptions.length}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-bold text-slate-500">진행 중</p>
              <p className="mt-1 text-2xl font-black text-blue-700">{activeCount}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-bold text-slate-500">예정</p>
              <p className="mt-1 text-2xl font-black text-emerald-700">{upcomingCount}</p>
            </div>
          </div>
        </div>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <Calendar events={subscriptions} hasCalendarFeed={hasCalendarFeed} />
      </section>

      <footer className="flex flex-col gap-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4" />
          <span>데이터 출처: 청약홈, LH 공공데이터</span>
        </div>
        {hasCalendarFeed && (
          <Link href="/calendar.ics" className="inline-flex items-center gap-2 font-bold text-blue-700 hover:text-blue-900">
            <Download className="h-4 w-4" />
            전체 일정 캘린더 구독(.ics)
          </Link>
        )}
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4" />
          <span>상세 자격은 반드시 원문 공고를 확인하세요.</span>
        </div>
      </footer>
    </div>
  );
}
