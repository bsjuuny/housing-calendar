/**
 * 화면·상세 페이지에 남길 일정의 범위.
 *
 * 예전에는 "올해 1월 1일 이후에 시작한 일정"만 남겼다. 그러면 해가 바뀌는 날
 * 12월에 접수를 시작해 아직 진행 중인 일정까지 한꺼번에 사라진다.
 * 달력 연도 대신 "최근 12개월 안에 걸친 일정"으로 본다.
 */
export const RETENTION_MONTHS = 12;

const YMD = /^\d{4}-\d{2}-\d{2}$/;

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 이 날짜(YYYY-MM-DD)보다 일찍 끝난 일정은 싣지 않는다. */
export function retentionCutoff(now: Date = new Date()): string {
  const cutoff = new Date(now.getFullYear(), now.getMonth() - RETENTION_MONTHS, now.getDate());
  return toLocalYmd(cutoff);
}

/**
 * 시작일이 없는 일정은 달력에 놓을 자리가 없어 제외한다(수집 쪽 감사 로그가 건수를 남긴다).
 * 종료일이 비었거나 형식이 다르면 시작일로 판단한다.
 */
export function isWithinRetention(
  event: { id?: string; startDate?: string; endDate?: string },
  cutoff: string,
): boolean {
  if (!event.id || !event.startDate || !YMD.test(event.startDate)) return false;
  const end = event.endDate && YMD.test(event.endDate) ? event.endDate : '';
  const lastDay = end > event.startDate ? end : event.startDate;
  return lastDay >= cutoff;
}
