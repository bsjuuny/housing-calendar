export type SubscriptionSource = 'LH' | 'HOME';
export type SubscriptionType =
  | 'APT'
  | 'OFFICETEL'
  | 'CITY_HOUSE'
  | 'PRIVATE_RENT'
  | 'PRE_APT'
  /** 무순위/잔여세대(청약홈 getRemndrLttotPblancDetail). 일반 APT와 같은 type이라
   *  화면에서 구분이 안 되던 것을 분리한 값. */
  | 'REMNDR';

/**
 * 상세 화면이 사용자에게 그대로 보여주는 공급 유형 라벨.
 *
 * Record로 둔 이유: type을 새로 추가하면 여기도 채우지 않으면 컴파일이 실패한다.
 * 라벨을 빼먹으면 'REMNDR' 같은 내부 코드값이 그대로 노출되기 때문이다.
 */
export const SUBSCRIPTION_TYPE_LABELS: Record<SubscriptionType, string> = {
  APT: 'APT',
  OFFICETEL: '오피스텔',
  CITY_HOUSE: '도시형생활주택',
  PRIVATE_RENT: '민간임대',
  PRE_APT: '사전청약',
  REMNDR: '무순위/잔여세대',
};

export interface SubscriptionEvent {
  id: string;
  title: string;
  source: SubscriptionSource;
  type: SubscriptionType;
  region: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  announcementDate: string; // YYYY-MM-DD
  url: string;
  isPremium?: boolean;
  price?: string;
  unitCount?: number;
  /** 청약홈 단지관리번호(HOUSE_MANAGE_NO). HOME 소스에만 존재, LH는 별도 식별체계라 없음. */
  complexId?: string;
  specialSupplyStart?: string; // 특별공급 접수 시작 (YYYY-MM-DD)
  specialSupplyEnd?: string;   // 특별공급 접수 종료 (YYYY-MM-DD)
  generalSupplyStart?: string; // 일반공급(1순위 해당지역 기준) 접수 시작 (YYYY-MM-DD)
  generalSupplyEnd?: string;   // 일반공급(1순위 해당지역 기준) 접수 종료 (YYYY-MM-DD)
}
