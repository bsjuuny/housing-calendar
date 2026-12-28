import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('HC-01: 브라우저 공개용 접두사가 붙은 공공데이터 키 이름을 읽지 않는다', () => {
    for (const dir of ['src', 'scripts']) {
        for (const file of fs.readdirSync(path.join(root, dir), { recursive: true })) {
            if (!/\.(tsx?|mjs|js)$/.test(file)) continue;
            assert.doesNotMatch(fs.readFileSync(path.join(root, dir, file), 'utf8'), /NEXT_PUBLIC_PUBLIC_DATA_KEY/, file);
        }
    }
});
