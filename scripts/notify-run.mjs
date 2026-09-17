/**
 * 텔레그램 알림 실행 엔트리.
 *
 * telegram-notifier.mjs가 앱 수집기(src/lib/api/index.ts)를 동적 import하므로 반드시
 * tsx로 실행해야 한다. 예전에는 scheduler가 `node -e "import(...)"`로 돌렸고, .ts를
 * 못 읽는 탓에 알림 쪽에 수집 로직 사본을 따로 두고 있었다 — 그 사본이 낡아서 LH 공고가
 * 알림에서 영구 누락됐다.
 *
 * 사용: npx tsx scripts/notify-run.mjs [scheduleKey]
 */
const scheduleKey = process.argv[2] || 'default';

const { runNotifier } = await import('./telegram-notifier.mjs');
await runNotifier(scheduleKey);
