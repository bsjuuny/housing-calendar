import { SubscriptionEvent } from '../types/subscription';

const formatDate = (raw: string) => {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 8) {
    return `${digits.substring(0, 4)}-${digits.substring(4, 6)}-${digits.substring(6, 8)}`;
  }
  return raw;
};

const LH_ENDPOINT = 'https://apis.data.go.kr/B552555/lhLeaseNoticeInfo1/lhLeaseNoticeInfo1';
const PAGE_SIZE = 100;
// 실측 617건(7페이지). 상한은 공고가 늘어도 견디도록 여유를 두되, 응답이 계속 가득 차서
// 무한 루프가 되는 일은 막는다.
const MAX_PAGES = 20;

/** LH 응답 항목 중 실제로 쓰는 필드만 선언한다(나머지는 무시). */
interface LhNoticeItem {
  PAN_ID?: string;
  PAN_NM?: string;
  /** 공고게시일. 이게 실제 필드명이다 — 아래 map() 주석 참고. */
  PAN_NT_ST_DT?: string;
  PAN_DT?: string;
  CLSG_DT?: string;
  PAN_ED_DT?: string;
  /** 지역명. CNP_NM이 아니라 이쪽이다 — 아래 map() 주석 참고. */
  CNP_CD_NM?: string;
  CNP_NM?: string;
  DTL_URL?: string;
  /** 공고 대분류. 실측값: 임대주택 / 토지 / 주거복지 / 분양주택 / 상가 / 공공분양(신혼희망) */
  UPP_AIS_TP_NM?: string;
}

/**
 * 주택 청약 캘린더에 실을 것만 남긴다.
 *
 * LH 공고에는 토지 공급공고(자동차정류장용지, 제조시설용지, 공동주택용지 등)와 상가
 * 공급공고가 섞여 있다. 실측 617건 중 토지 207 + 상가 54 = 261건(42%)으로 양이 많아
 * 주택 일정을 덮어 버린다. 목록에 없는(=처음 보는) 유형은 남긴다 — 새 유형이 생겼을 때
 * 조용히 사라지는 쪽이 더 나쁜 실패다.
 */
const EXCLUDED_UPP_AIS_TP_NM = new Set(['토지', '상가']);

function hasDsList(value: unknown): value is { dsList: LhNoticeItem[] } {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { dsList?: unknown }).dsList)
  );
}

/** LH 응답은 버전/엔드포인트마다 dsList 위치가 달라서 형태를 보고 꺼낸다. */
function extractItems(data: unknown): LhNoticeItem[] {
  if (Array.isArray(data)) {
    for (const part of data) {
      if (hasDsList(part)) return part.dsList;
    }
    return [];
  }
  if (hasDsList(data)) return data.dsList;
  const d = data as { items?: unknown; row?: unknown };
  if (Array.isArray(d?.items)) return d.items as LhNoticeItem[];
  if (Array.isArray(d?.row)) return d.row as LhNoticeItem[];
  return [];
}

export async function fetchLH(): Promise<SubscriptionEvent[]> {
  // 공공데이터 키는 서버(빌드) 전용 이름 PUBLIC_DATA_KEY 로 읽는다. NEXT_PUBLIC_ 이름은 클라이언트 번들에
  // 들어갈 수 있어 쓰지 않을 예정 — 마지막 정리 단계 전까지만 예비로 남긴다(2026-09-30).
  const LH_API_KEY = process.env.LH_API_KEY || process.env.PUBLIC_DATA_KEY || process.env.NEXT_PUBLIC_PUBLIC_DATA_KEY;
  if (!LH_API_KEY) {
    console.warn('[LH] Missing LH_API_KEY');
    return [];
  }
  const decodedKey = decodeURIComponent(LH_API_KEY);

  const fetchPage = async (page: number): Promise<LhNoticeItem[]> => {
    const urlObj = new URL(LH_ENDPOINT);
    urlObj.searchParams.set('serviceKey', decodedKey);
    urlObj.searchParams.set('PG_SZ', String(PAGE_SIZE));
    urlObj.searchParams.set('PAGE', String(page));
    urlObj.searchParams.set('_type', 'json');

    const response = await fetch(urlObj.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'No Body');
      console.error(`[LH] API Error on page ${page}: ${response.status} - ${errorText.slice(0, 200)}`);
      return [];
    }

    const text = await response.text();
    if (text.trim().startsWith('<?xml')) {
      console.warn('[LH] Received XML. Key may not be authorized for JSON or data exists as XML only.');
      return [];
    }

    const items = extractItems(JSON.parse(text));
    if (items.length === 0 && page === 1) {
      console.warn(`[LH] No items on page 1. Body head: ${text.slice(0, 120)}`);
    }
    return items;
  };

  try {
    // 전진 페이지네이션. 예전에는 page=1 / 100건만 받아서 실측 617건 중 517건을 통째로
    // 버리고 있었다. 마지막 페이지는 PAGE_SIZE보다 적게 오므로 그때 멈춘다.
    const items: LhNoticeItem[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const pageItems = await fetchPage(page);
      items.push(...pageItems);
      if (pageItems.length < PAGE_SIZE) break;
    }
    const housingItems = items.filter(
      (item) => !EXCLUDED_UPP_AIS_TP_NM.has((item.UPP_AIS_TP_NM || '').trim()),
    );
    console.error(
      `[LH] ✅ ${items.length}건 수집, 토지·상가 ${items.length - housingItems.length}건 제외 → ${housingItems.length}건`,
    );

    return housingItems.map((item) => {
      // 공고게시일은 PAN_NT_ST_DT다. 예전 코드는 응답에 존재하지 않는 PAN_NT_DT를 먼저 보고
      // PAN_DT로 폴백했는데, PAN_DT는 실측 617건 중 221건(36%)이 빈 문자열이다(토지·상가
      // 공고에서 특히 비어 있다). 그 결과 startDate가 ''가 되고, lib/api/index.ts의
      // `startDate >= '2026-01-01'` 비교에서 ''는 false가 되어 조용히 사라졌다.
      // PAN_NT_ST_DT를 쓰면 빈 건이 0/617이 된다.
      const ntDt = item.PAN_NT_ST_DT || item.PAN_DT || '';
      const clsgDt = item.CLSG_DT || item.PAN_ED_DT || '';

      return {
        id: `lh-${item.PAN_ID || Math.random()}`,
        title: item.PAN_NM || 'LH 주택공고',
        source: 'LH' as const,
        type: 'APT' as const,
        // 지역명 필드는 CNP_CD_NM이다. 예전 코드는 CNP_NM(존재하지 않는 필드)을 봐서 전건이
        // '전국'으로 떨어졌고, 그 탓에 캘린더의 지역 필터(서울/경기/인천)를 누르면 LH 공고가
        // 한 건도 남지 않았다.
        region: item.CNP_CD_NM || item.CNP_NM || '전국',
        startDate: formatDate(ntDt),
        endDate: formatDate(clsgDt),
        announcementDate: formatDate(ntDt),
        // 개별 공고 상세 링크(DTL_URL)가 있으면 그걸 쓰고, 없을 때만 LH 청약 홈으로 폴백.
        url: item.DTL_URL || `https://apply.lh.or.kr/`,
      };
    });
  } catch (error) {
    console.error('[LH] Critical Fetch Error:', error);
    return [];
  }
}
