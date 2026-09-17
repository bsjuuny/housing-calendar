'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Filter,
  Search,
  Star,
} from 'lucide-react';
import { SubscriptionEvent } from '@/lib/types/subscription';
import { useAppStore } from '@/store/useAppStore';
import { buildIcsCalendar } from '@/lib/ics';
import { cn } from '@/lib/utils';
import PremiumMobileDashboard from './PremiumMobileDashboard';

interface CalendarProps {
  events: SubscriptionEvent[];
  hasCalendarFeed?: boolean;
}

const sourceLabel: Record<string, string> = {
  ALL: '전체',
  HOME: '청약홈',
  LH: 'LH',
};

const regionFilters = [
  { key: 'ALL', label: '전국', matcher: () => true },
  { key: 'SEOUL', label: '서울', matcher: (region: string) => region.includes('서울') },
  { key: 'GYEONGGI', label: '경기', matcher: (region: string) => region.includes('경기') },
  { key: 'INCHEON', label: '인천', matcher: (region: string) => region.includes('인천') },
];

const getSourceStyle = (source: string) =>
  source === 'LH'
    ? 'border-blue-200 bg-blue-50 text-blue-700'
    : 'border-rose-200 bg-rose-50 text-rose-700';

const eventPath = (event: SubscriptionEvent) => `/event/${String(event.id).replace(/[\/\s]/g, '-')}`;

export default function Calendar({ events, hasCalendarFeed = false }: CalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [activeSource, setActiveSource] = useState<'ALL' | 'HOME' | 'LH'>('ALL');
  const [activeRegion, setActiveRegion] = useState('ALL');
  const { searchQuery, setSearchQuery, favorites, toggleFavorite, showFavoritesOnly, setShowFavoritesOnly } = useAppStore();

  const monthStart = startOfMonth(currentDate);
  const monthDays = eachDayOfInterval({
    start: startOfWeek(monthStart, { weekStartsOn: 0 }),
    end: endOfWeek(endOfMonth(monthStart), { weekStartsOn: 0 }),
  });

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const regionFilter = regionFilters.find((region) => region.key === activeRegion) || regionFilters[0];

    return events
      .filter((event) => {
        const matchSource = activeSource === 'ALL' || event.source === activeSource;
        const matchRegion = regionFilter.matcher(event.region || '');
        const matchSearch = !query || `${event.title} ${event.region}`.toLowerCase().includes(query);
        const matchFavorites = !showFavoritesOnly || favorites.includes(String(event.id));
        return matchSource && matchRegion && matchSearch && matchFavorites;
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [events, activeSource, activeRegion, searchQuery, showFavoritesOnly, favorites]);

  const getEventsForDay = (day: Date) => {
    const dateStr = format(day, 'yyyy-MM-dd');
    return filteredEvents.filter((event) => event.startDate <= dateStr && dateStr <= event.endDate);
  };

  const selectedEvents = getEventsForDay(selectedDate);

  const handleExportFavorites = () => {
    const favoriteEvents = events.filter((event) => favorites.includes(String(event.id)));
    if (favoriteEvents.length === 0) {
      window.alert('즐겨찾기한 공고가 없습니다. 관심 있는 공고의 별표를 먼저 눌러주세요.');
      return;
    }
    const ics = buildIcsCalendar(favoriteEvents, '즐겨찾기 청약 일정');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'favorites.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="lg:hidden">
        <PremiumMobileDashboard events={events} hasCalendarFeed={hasCalendarFeed} />
      </div>

      <div className="hidden lg:block">
        <div className="border-b border-slate-200 px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentDate(subMonths(currentDate, 1))}
                  className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                  aria-label="이전 달"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h2 className="min-w-[190px] text-center text-2xl font-black tracking-tight text-slate-950">
                  {format(currentDate, 'yyyy년 M월', { locale: ko })}
                </h2>
                <button
                  onClick={() => setCurrentDate(addMonths(currentDate, 1))}
                  className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                  aria-label="다음 달"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <button
                  onClick={() => {
                    const now = new Date();
                    setCurrentDate(now);
                    setSelectedDate(now);
                  }}
                  className="rounded-md border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  오늘
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-bold transition-colors',
                  showFavoritesOnly
                    ? 'border-amber-300 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                )}
              >
                <Star className={cn('h-4 w-4', showFavoritesOnly && 'fill-current')} />
                관심 공고
              </button>
              <button
                onClick={handleExportFavorites}
                className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                관심 일정 저장
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-[1fr_auto_auto] gap-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="공고명, 지역 검색"
                className="h-11 w-full rounded-md border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
              />
            </label>

            <div className="flex rounded-md border border-slate-200 bg-slate-50 p-1">
              {(['ALL', 'HOME', 'LH'] as const).map((source) => (
                <button
                  key={source}
                  onClick={() => setActiveSource(source)}
                  className={cn(
                    'min-w-20 rounded px-3 py-2 text-sm font-bold transition-colors',
                    activeSource === source ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800',
                  )}
                >
                  {sourceLabel[source]}
                </button>
              ))}
            </div>

            <div className="flex rounded-md border border-slate-200 bg-slate-50 p-1">
              {regionFilters.map((region) => (
                <button
                  key={region.key}
                  onClick={() => setActiveRegion(region.key)}
                  className={cn(
                    'min-w-14 rounded px-3 py-2 text-sm font-bold transition-colors',
                    activeRegion === region.key ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800',
                  )}
                >
                  {region.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_380px]">
          <div className="overflow-hidden border-r border-slate-200">
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
              {['일', '월', '화', '수', '목', '금', '토'].map((day, index) => (
                <div
                  key={day}
                  className={cn(
                    'px-3 py-2 text-center text-xs font-black',
                    index === 0 ? 'text-rose-600' : index === 6 ? 'text-blue-600' : 'text-slate-500',
                  )}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {monthDays.map((day) => {
                const dayEvents = getEventsForDay(day);
                const isSelected = isSameDay(day, selectedDate);

                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(day)}
                    className={cn(
                      'min-h-[128px] border-b border-r border-slate-100 p-2 text-left transition-colors hover:bg-blue-50/60',
                      !isSameMonth(day, monthStart) && 'bg-slate-50 text-slate-300',
                      isSelected && 'bg-blue-50 ring-2 ring-inset ring-blue-500',
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span
                        className={cn(
                          'flex h-7 w-7 items-center justify-center rounded-full text-sm font-black',
                          isToday(day) ? 'bg-blue-600 text-white' : 'text-slate-700',
                          !isSameMonth(day, monthStart) && !isToday(day) && 'text-slate-300',
                        )}
                      >
                        {format(day, 'd')}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((event) => (
                        <div key={event.id} className={cn('truncate rounded border px-2 py-1 text-[11px] font-bold', getSourceStyle(event.source))}>
                          {event.title}
                        </div>
                      ))}
                      {dayEvents.length > 3 && (
                        <div className="px-2 text-[11px] font-bold text-slate-500">+{dayEvents.length - 3}개 더보기</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="flex max-h-[842px] flex-col bg-slate-50/70">
            <div className="border-b border-slate-200 p-5">
              <div className="flex items-center gap-2 text-sm font-black text-slate-950">
                <CalendarIcon className="h-4 w-4 text-blue-600" />
                {format(selectedDate, 'M월 d일 EEEE', { locale: ko })}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                조건에 맞는 일정 {selectedEvents.length}개
              </p>
            </div>

            <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
              {selectedEvents.length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-center">
                  <Filter className="h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-bold text-slate-500">선택한 날짜에 일정이 없습니다.</p>
                </div>
              ) : (
                selectedEvents.map((event) => {
                  const favorite = favorites.includes(String(event.id));

                  return (
                    <Link
                      key={event.id}
                      href={eventPath(event)}
                      className="block min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className={cn('rounded-full border px-2.5 py-1 text-[11px] font-black', getSourceStyle(event.source))}>
                          {sourceLabel[event.source] || event.source}
                        </span>
                        <button
                          onClick={(clickEvent) => {
                            clickEvent.preventDefault();
                            toggleFavorite(String(event.id));
                          }}
                          className={cn('rounded-md p-1 text-slate-400 hover:bg-amber-50 hover:text-amber-500', favorite && 'text-amber-500')}
                          aria-label={favorite ? '관심 공고 해제' : '관심 공고 저장'}
                        >
                          <Star className={cn('h-4 w-4', favorite && 'fill-current')} />
                        </button>
                      </div>
                      <h3 className="mt-3 line-clamp-2 break-words text-sm font-black leading-5 text-slate-950">
                        {event.title}
                      </h3>
                      <dl className="mt-3 grid gap-3 text-xs text-slate-600">
                        <div>
                          <dt className="font-bold text-slate-400">지역</dt>
                          <dd className="mt-1 break-words leading-5 text-slate-700">{event.region || '전국'}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="font-bold text-slate-400">접수</dt>
                          <dd className="shrink-0 font-bold tabular-nums">{event.startDate} ~ {event.endDate}</dd>
                        </div>
                      </dl>
                      <div className="mt-4 inline-flex items-center gap-1 text-xs font-black text-blue-700">
                        상세 보기
                        <ExternalLink className="h-3.5 w-3.5" />
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
