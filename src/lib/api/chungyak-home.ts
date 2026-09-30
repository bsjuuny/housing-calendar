import { SubscriptionEvent } from '../types/subscription';

const formatDate = (raw: string) => {
    if (!raw) return '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 8) {
        return `${digits.substring(0, 4)}-${digits.substring(4, 6)}-${digits.substring(6, 8)}`;
    }
    return raw;
};

/**
 * 청약홈 응답 항목. 엔드포인트마다 필드 집합이 달라서(일반 APT는 RCEPT_BGNDE,
 * 잔여세대는 SUBSCRPT_RCEPT_BGNDE 등) 공통으로 느슨하게 다룬다. 값은 문자열이거나 null이다.
 */
type ApplyhomeItem = Record<string, string | null | undefined>;

const fetchPages = async (
  endpoint: string,
  API_KEY: string,
  pageCount: number,
): Promise<ApplyhomeItem[]> => {
    const fetchPage = async (p: number) => {
        const url = `https://api.odcloud.kr/api/ApplyhomeInfoDetailSvc/v1/${endpoint}?page=${p}&perPage=100&serviceKey=${API_KEY}`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!resp.ok) {
            console.error(`[HOME] Page ${p} (${endpoint}) fetch failed: ${resp.status}`);
            return [];
        }
        const d = await resp.json().catch(() => ({}));
        return d.data || [];
    };
    const pages = await Promise.all(Array.from({ length: pageCount }, (_, i) => fetchPage(i + 1)));
    return pages.flat();
};

export async function fetchChungyakHome(): Promise<SubscriptionEvent[]> {
    // 공공데이터 키는 서버(빌드) 전용 이름 PUBLIC_DATA_KEY 로 읽는다. NEXT_PUBLIC_ 이름은 클라이언트 번들에
    // 들어갈 수 있어 쓰지 않을 예정 — 마지막 정리 단계 전까지만 예비로 남긴다(2026-09-30).
    const API_KEY = process.env.CHUNGYAK_HOME_API_KEY || process.env.PUBLIC_DATA_KEY || process.env.NEXT_PUBLIC_PUBLIC_DATA_KEY;

    if (!API_KEY) {
        console.warn('[HOME] Missing API_KEY');
        return [];
    }

    try {
        // 일반 APT 청약 (총 ~2700건, 10페이지 = 1000건 커버)
        const aptItems = await fetchPages('getAPTLttotPblancDetail', API_KEY, 10);
        console.error(`[HOME] ✅ APT 일반: ${aptItems.length}건`);

        // 잔여세대/무순위 청약 (총 ~1500건, 16페이지 = 전체 커버)
        const remndrItems = await fetchPages('getRemndrLttotPblancDetail', API_KEY, 16);
        console.error(`[HOME] ✅ APT 잔여세대: ${remndrItems.length}건`);

        const aptEvents: SubscriptionEvent[] = aptItems.map((item: ApplyhomeItem) => ({
            id: `home-${item.PBLANC_NO || Math.random()}`,
            title: item.HOUSE_NM || '청약홈 공고',
            source: 'HOME',
            type: 'APT',
            region: item.HSSPLY_ADRES || '',
            startDate: formatDate(item.RCEPT_BGNDE || ''),
            endDate: formatDate(item.RCEPT_ENDDE || ''),
            announcementDate: formatDate(item.RCRIT_PBLANC_DE || ''),
            url: item.PBLANC_URL || 'https://www.applyhome.co.kr/',
            unitCount: parseInt(item.TOT_SUPLY_HSHLDCO || item.TOT_HSSPLY_CO || '0', 10) || 0,
            complexId: item.HOUSE_MANAGE_NO || undefined,
            specialSupplyStart: formatDate(item.SPSPLY_RCEPT_BGNDE || ''),
            specialSupplyEnd: formatDate(item.SPSPLY_RCEPT_ENDDE || ''),
            generalSupplyStart: formatDate(item.GNRL_RNK1_CRSPAREA_RCPTDE || ''),
            generalSupplyEnd: formatDate(item.GNRL_RNK1_CRSPAREA_ENDDE || ''),
        }));

        const remndrEvents: SubscriptionEvent[] = remndrItems.map((item: ApplyhomeItem) => {
            // 잔여세대는 접수일이 별도 필드로 분리된다. 실측(100건 표본)으로 채워진 비율은
            // SUBSCRPT_RCEPT_BGNDE 100/100, GNRL_RCEPT_BGNDE 7/100, SPSPLY_RCEPT_BGNDE 4/100 -
            // 즉 SUBSCRPT_*가 사실상 유일한 실접수일이고 나머지는 보조 정보다.
            const bgnde = item.SPSPLY_RCEPT_BGNDE || item.SUBSCRPT_RCEPT_BGNDE || item.GNRL_RCEPT_BGNDE || '';
            const endde = item.SPSPLY_RCEPT_ENDDE || item.SUBSCRPT_RCEPT_ENDDE || item.GNRL_RCEPT_ENDDE || '';
            const houseName = item.HOUSE_NM || '청약홈 잔여세대';
            return {
                id: `home-${item.PBLANC_NO || Math.random()}`,
                // 무순위/잔여세대가 일반 APT 청약과 source·type이 모두 같아서 화면에서 전혀
                // 구분되지 않았다(실측: 배포 데이터 609건이 전부 type='APT'였고, 운영 페이지
                // HTML에 '무순위'라는 문자열이 0회 등장). 제목에 표기를 붙여 목록·캘린더·검색·
                // 텔레그램 알림 어디서든 UI 수정 없이 바로 드러나게 한다.
                title: `〖무순위〗 ${houseName}`,
                source: 'HOME',
                type: 'REMNDR',
                region: item.HSSPLY_ADRES || '',
                startDate: formatDate(bgnde),
                endDate: formatDate(endde),
                announcementDate: formatDate(item.RCRIT_PBLANC_DE || ''),
                url: item.PBLANC_URL || 'https://www.applyhome.co.kr/',
                unitCount: parseInt(item.TOT_SUPLY_HSHLDCO || '0', 10) || 0,
                complexId: item.HOUSE_MANAGE_NO || undefined,
                // 예전에는 이 네 필드를 아예 넣지 않아서, 상세 화면의 공급 일정 블록이
                // `specialSupplyStart || generalSupplyStart` 조건에 걸려 무순위 건에서는
                // 항상 통째로 사라졌다. 값이 있는 건에서는 채워 준다(없으면 ''이 되고
                // 블록은 지금처럼 숨는다).
                specialSupplyStart: formatDate(item.SPSPLY_RCEPT_BGNDE || ''),
                specialSupplyEnd: formatDate(item.SPSPLY_RCEPT_ENDDE || ''),
                generalSupplyStart: formatDate(item.GNRL_RCEPT_BGNDE || ''),
                generalSupplyEnd: formatDate(item.GNRL_RCEPT_ENDDE || ''),
            };
        });

        const combined = [...aptEvents, ...remndrEvents];
        console.error(`[HOME] ✅ 총 ${combined.length}건 (일반 ${aptEvents.length} + 잔여세대 ${remndrEvents.length})`);
        return combined;
    } catch (error) {
        console.error('Error fetching Chungyak Home:', error);
        return [];
    }
}
