// 실행: npx tsx --test test/retention.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWithinRetention, retentionCutoff } from '../src/lib/retention.ts';

test('HC-02: 해가 바뀐 날에도 12월에 시작해 진행 중인 일정이 남는다', () => {
    const cutoff = retentionCutoff(new Date(2027, 0, 1, 6, 0));
    assert.equal(cutoff, '2026-01-01');
    assert.equal(isWithinRetention({ id: 'a', startDate: '2026-12-28', endDate: '2027-01-08' }, cutoff), true);
    assert.equal(isWithinRetention({ id: 'b', startDate: '2026-12-30', endDate: '2026-12-31' }, cutoff), true);
    assert.equal(isWithinRetention({ id: 'c', startDate: '2027-01-25', endDate: '2027-01-27' }, cutoff), true);
});

test('HC-02: 12개월보다 전에 끝난 일정은 빠지고, 그 전에 시작했어도 기간 안에 끝나면 남는다', () => {
    const cutoff = retentionCutoff(new Date(2027, 2, 15));
    assert.equal(cutoff, '2026-03-15');
    assert.equal(isWithinRetention({ id: 'a', startDate: '2026-03-01', endDate: '2026-03-14' }, cutoff), false);
    assert.equal(isWithinRetention({ id: 'b', startDate: '2026-03-01', endDate: '2026-03-15' }, cutoff), true);
});

test('HC-02: 시작일이 없거나 id 가 없으면 제외하고, 종료일이 비면 시작일로 판단한다', () => {
    const cutoff = '2026-01-01';
    assert.equal(isWithinRetention({ id: 'a', startDate: '', endDate: '2026-06-01' }, cutoff), false);
    assert.equal(isWithinRetention({ id: '', startDate: '2026-06-01', endDate: '2026-06-02' }, cutoff), false);
    assert.equal(isWithinRetention({ id: 'a', startDate: '2026-06-01', endDate: '' }, cutoff), true);
    assert.equal(isWithinRetention({ id: 'a', startDate: '2025-12-31', endDate: '' }, cutoff), false);
    assert.equal(isWithinRetention({ id: 'a', startDate: '2026-06-01', endDate: '미정' }, cutoff), true);
});

test('HC-02: 2월 29일처럼 전년도에 없는 날짜도 날짜 문자열로 나온다', () => {
    assert.match(retentionCutoff(new Date(2028, 1, 29)), /^2027-0[23]-\d{2}$/);
});
