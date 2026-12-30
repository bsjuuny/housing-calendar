import { SubscriptionEvent } from '../types/subscription';
import { fetchChungyakHome } from './chungyak-home';
import { fetchLH } from './lh';
import { dedupeEvents } from '../dedup';
import { isWithinRetention, retentionCutoff } from '../retention';

let cachedSubscriptions: SubscriptionEvent[] | null = null;
let lastFetchTime = 0;
const CACHE_TTL = 1000 * 60 * 5; // 5 minutes cache

export async function getAllSubscriptions(): Promise<SubscriptionEvent[]> {
  const now = Date.now();
  if (cachedSubscriptions && (now - lastFetchTime < CACHE_TTL)) {
    console.log(`[CACHE] Returning ${cachedSubscriptions.length} items from memory`);
    return cachedSubscriptions;
  }

  console.log(`[DEBUG] Fetching subscriptions at ${new Date().toLocaleString('ko-KR')} (Server-side)`);

  try {
    const results = await Promise.allSettled([
      fetchChungyakHome(),
      fetchLH(),
    ]);

    const combined: SubscriptionEvent[] = [];
    const sourceNames = ['HOME', 'LH'];

    results.forEach((res, i) => {
      if (res.status === 'fulfilled') {
        const count = Array.isArray(res.value) ? res.value.length : 0;
        console.log(`[API:${sourceNames[i]}] ✅ Fetched ${count} items`);
        if (count > 0) combined.push(...res.value);
      } else {
        console.error(`[API:${sourceNames[i]}] ❌ Failed:`, res.reason);
      }
    });

    console.log(`[TOTAL] Combined ${combined.length} items`);

    const deduped = dedupeEvents(combined);
    if (deduped.length !== combined.length) {
      console.log(`[DEDUP] Removed ${combined.length - deduped.length} LH announcements already listed on 청약홈`);
    }

    // 최근 12개월 안에 걸친 일정만 남긴다 (빌드 및 런타임 최적화).
    // 달력 연도로 자르면 1월 1일에 12월 시작·진행 중 일정까지 사라진다 → retention.ts 참고.
    const cutoff = retentionCutoff();

    // startDate가 ''이면 아래 필터에서 조용히 사라진다.
    // 수집 쪽 필드명이 틀렸을 때 증상이 "데이터가 안 나온다"로만 보여서 원인을 찾기
    // 어려웠으므로(실제로 LH가 이 경로로 36%를 잃고 있었다) 건수를 소스별로 남긴다.
    const missingDate = deduped.filter(e => !e.startDate);
    if (missingDate.length > 0) {
      const bySource = missingDate.reduce<Record<string, number>>((acc, e) => {
        acc[e.source] = (acc[e.source] || 0) + 1;
        return acc;
      }, {});
      console.warn(
        `[DATA AUDIT] startDate가 비어 기간 필터에서 제외된 ${missingDate.length}건:`,
        JSON.stringify(bySource),
      );
    }

    const filtered = deduped.filter(e => isWithinRetention(e, cutoff)).sort((a, b) => a.startDate.localeCompare(b.startDate));

    console.log(`[DATA AUDIT] Filtered (ends on/after ${cutoff}) Total: ${filtered.length} items (Excluded ${deduped.length - filtered.length} legacy items)`);

    cachedSubscriptions = filtered;
    lastFetchTime = now;

    return filtered;
  } catch (error) {
    console.error('API Aggregation Error:', error);
    return [];
  }
}
