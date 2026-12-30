import fs from 'fs';
import path from 'path';
import type { Metadata } from 'next';
import { getAllSubscriptions } from '@/lib/api';
import { SubscriptionEvent, SUBSCRIPTION_TYPE_LABELS } from '@/lib/types/subscription';
import EventDetailContent from '@/components/calendar/EventDetailContent';
import { isWithinRetention, retentionCutoff } from '@/lib/retention';

const EVENTS_CACHE_PATH = path.join(process.cwd(), '.next-build-cache', 'events.json');

export const dynamicParams = false;

export async function generateStaticParams() {
  const events = await getAllSubscriptions();

  if (!events || events.length === 0) {
    console.warn('!!!! [BUILD WARNING] No events found during static generation. Using skip-id.');
    return [{ id: 'skip' }];
  }

  // 빌드 중 이벤트 데이터를 파일로 저장해 Page에서 일관되게 참조합니다.
  fs.mkdirSync(path.dirname(EVENTS_CACHE_PATH), { recursive: true });
  fs.writeFileSync(EVENTS_CACHE_PATH, JSON.stringify(events), 'utf-8');

  // 수집 단계와 같은 기준(최근 12개월 안에 걸친 일정)으로 상세 페이지를 만든다.
  // 여기만 달력 연도로 자르면 1월 1일에 진행 중 일정의 상세 페이지가 없어져 링크가 404 가 된다.
  const cutoff = retentionCutoff();

  const params = events
    .filter(event => isWithinRetention(event, cutoff))
    .map((event) => ({
      id: toSlug(event.id),
    }));

  console.error(`!!!! [BUILD SUCCESS] Generating ${params.length} static event pages (ends on/after ${cutoff}).`);
  return params;
}

const SITE_URL = 'https://bsjuuny2026.mycafe24.com/housingcalendar';

const toSlug = (id: string) => String(id).replace(/[\/\s]/g, '-');

// generateStaticParams에서 저장한 캐시를 읽어 일관성 보장
async function loadEvents(): Promise<SubscriptionEvent[]> {
  try {
    return JSON.parse(fs.readFileSync(EVENTS_CACHE_PATH, 'utf-8')) as SubscriptionEvent[];
  } catch {
    return getAllSubscriptions();
  }
}

async function findEvent(id: string): Promise<SubscriptionEvent | undefined> {
  // 찾을 때도 동일한 정제 로직을 적용합니다.
  return (await loadEvents()).find((e) => toSlug(e.id) === id);
}

/** "인천광역시 중구 영종하늘도시 ..." → "인천광역시 중구" (검색 결과에 보이는 짧은 지역명) */
function shortRegion(region: string): string {
  return (region || '').trim().split(/\s+/).slice(0, 2).join(' ');
}

const range = (a?: string, b?: string) => (a ? (b && b !== a ? `${a}~${b}` : a) : '');

/** 검색 결과에 나오는 제목·설명. 공고마다 달라야 검색엔진이 같은 페이지로 묶지 않는다. */
function eventMetadata(event: SubscriptionEvent | undefined, id: string): Metadata {
  if (!event) return { title: '청약 공고', robots: { index: false } };
  const typeLabel = SUBSCRIPTION_TYPE_LABELS[event.type] ?? '';
  const label = typeLabel === 'APT' ? '아파트' : typeLabel;
  const region = shortRegion(event.region);
  // 같은 단지의 무순위가 여러 차례 나오므로 접수 연월을 넣어 제목을 구분한다.
  const ym = /^\d{4}-\d{2}/.test(event.startDate || '') ? event.startDate.slice(0, 7).replace('-', '.') : '';
  const title = `${event.title} 청약 일정${ym ? ` ${ym}` : ''}${region ? ` (${region})` : ''}`;
  const parts = [
    `${event.source === 'LH' ? 'LH' : '청약홈'} ${label} 공고`.replace(/\s+/g, ' ').trim(),
    region,
    event.unitCount ? `${event.unitCount}세대` : '',
    event.announcementDate ? `모집공고 ${event.announcementDate}` : '',
    range(event.specialSupplyStart, event.specialSupplyEnd) && `특별공급 ${range(event.specialSupplyStart, event.specialSupplyEnd)}`,
    range(event.generalSupplyStart, event.generalSupplyEnd) && `1순위 ${range(event.generalSupplyStart, event.generalSupplyEnd)}`,
    !event.specialSupplyStart && !event.generalSupplyStart && range(event.startDate, event.endDate)
      ? `접수 ${range(event.startDate, event.endDate)}`
      : '',
  ].filter(Boolean);
  const description = `${event.title} ${parts.join(' · ')}. 청약 접수 일정과 공고 원문 링크를 확인하세요.`;
  const url = `${SITE_URL}/event/${id}/`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'article', locale: 'ko_KR', siteName: '주택 청약 캘린더' },
  };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return eventMetadata(await findEvent(id), id);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await findEvent(id);
  return <EventDetailContent event={event || null} />;
}
