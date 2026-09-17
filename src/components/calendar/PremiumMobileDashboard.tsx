'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { addDays, format, isSameDay, isToday } from 'date-fns';
import { ko } from 'date-fns/locale';
import { CalendarDays, Download, MapPin, Search, Star } from 'lucide-react';
import { SubscriptionEvent } from '@/lib/types/subscription';
import { useAppStore } from '@/store/useAppStore';
import { buildIcsCalendar } from '@/lib/ics';
import { cn } from '@/lib/utils';

interface PremiumMobileDashboardProps {
  events: SubscriptionEvent[];
  hasCalendarFeed?: boolean;
}

const eventPath = (event: SubscriptionEvent) => `/event/${String(event.id).replace(/[\/\s]/g, '-')}`;

export default function PremiumMobileDashboard({ events, hasCalendarFeed = false }: PremiumMobileDashboardProps) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [activeSource, setActiveSource] = useState<'ALL' | 'HOME' | 'LH'>('ALL');
  const { searchQuery, setSearchQuery, favorites, toggleFavorite, showFavoritesOnly, setShowFavoritesOnly } = useAppStore();

  const dateRibbon = useMemo(() => Array.from({ length: 21 }, (_, index) => addDays(new Date(), index - 4)), []);

  const dayEvents = useMemo(() => {
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const query = searchQuery.trim().toLowerCase();

    return events
      .filter((event) => {
        const matchDate = event.startDate <= dateStr && dateStr <= event.endDate;
        const matchSource = activeSource === 'ALL' || event.source === activeSource;
        const matchSearch = !query || `${event.title} ${event.region}`.toLowerCase().includes(query);
        const matchFavorites = !showFavoritesOnly || favorites.includes(String(event.id));
        return matchDate && matchSource && matchSearch && matchFavorites;
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [events, selectedDate, activeSource, searchQuery, showFavoritesOnly, favorites]);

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
    <div className="bg-white">
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black tracking-tight text-slate-950">청약 일정</h2>
            <p className="mt-1 text-xs text-slate-500">날짜를 눌러 공고를 확인하세요.</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
              className={cn(
                'rounded-md border p-2',
                showFavoritesOnly ? 'border-amber-300 bg-amber-50 text-amber-600' : 'border-slate-200 text-slate-500',
              )}
              aria-label="관심 공고만 보기"
            >
              <Star className={cn('h-5 w-5', showFavoritesOnly && 'fill-current')} />
            </button>
            <button
              onClick={handleExportFavorites}
              className="rounded-md border border-slate-200 p-2 text-slate-500"
              aria-label="관심 일정 저장"
            >
              <Download className="h-5 w-5" />
            </button>
          </div>
        </div>

        <label className="relative mt-4 block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="공고명, 지역 검색"
            className="h-11 w-full rounded-md border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
          />
        </label>

        <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
          {(['ALL', 'HOME', 'LH'] as const).map((source) => (
            <button
              key={source}
              onClick={() => setActiveSource(source)}
              className={cn(
                'shrink-0 rounded-full border px-4 py-2 text-xs font-black',
                activeSource === source
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600',
              )}
            >
              {source === 'ALL' ? '전체' : source === 'HOME' ? '청약홈' : 'LH'}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border-b border-slate-200 px-4 py-3 no-scrollbar">
        <div className="flex gap-2">
          {dateRibbon.map((date) => {
            const selected = isSameDay(date, selectedDate);
            return (
              <button
                key={date.toISOString()}
                onClick={() => setSelectedDate(date)}
                className={cn(
                  'flex min-w-[58px] shrink-0 flex-col items-center rounded-md border px-2 py-3',
                  selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600',
                )}
              >
                <span className="text-[11px] font-bold">{format(date, 'EEE', { locale: ko })}</span>
                <span className="mt-1 text-lg font-black">{format(date, 'd')}</span>
                {isToday(date) && <span className={cn('mt-1 h-1.5 w-1.5 rounded-full', selected ? 'bg-white' : 'bg-blue-600')} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-4 py-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-black text-slate-950">{format(selectedDate, 'M월 d일 EEEE', { locale: ko })}</h3>
          </div>
          <span className="text-xs font-bold text-slate-500">{dayEvents.length}개</span>
        </div>

        {hasCalendarFeed && (
          <Link href="/calendar.ics" className="mb-4 inline-flex text-xs font-bold text-blue-700">
            전체 일정 캘린더 구독(.ics)
          </Link>
        )}

        <div className="space-y-3">
          {dayEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-12 text-center text-sm font-bold text-slate-500">
              선택한 날짜에 일정이 없습니다.
            </div>
          ) : (
            dayEvents.map((event) => {
              const favorite = favorites.includes(String(event.id));

              return (
                <Link key={event.id} href={eventPath(event)} className="block min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] font-black',
                        event.source === 'LH'
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700',
                      )}
                    >
                      {event.source === 'HOME' ? '청약홈' : event.source}
                    </span>
                    <button
                      onClick={(clickEvent) => {
                        clickEvent.preventDefault();
                        toggleFavorite(String(event.id));
                      }}
                      className={cn('rounded-md p-1 text-slate-400', favorite && 'text-amber-500')}
                      aria-label={favorite ? '관심 공고 해제' : '관심 공고 저장'}
                    >
                      <Star className={cn('h-5 w-5', favorite && 'fill-current')} />
                    </button>
                  </div>
                  <h4 className="mt-3 break-words text-base font-black leading-6 text-slate-950">{event.title}</h4>
                  <div className="mt-3 flex items-start gap-2 text-xs font-bold text-slate-500">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="min-w-0 break-words leading-5">{event.region || '전국'}</span>
                  </div>
                  <p className="mt-2 text-xs font-bold tabular-nums text-slate-600">
                    {event.startDate} ~ {event.endDate}
                  </p>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
