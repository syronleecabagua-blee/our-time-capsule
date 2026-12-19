import assert from 'node:assert/strict';
import { relationshipCount, parseDay } from '../src/anniversary.js';

assert.equal(parseDay('2025-02-30'), null);
assert.equal(relationshipCount('2025-05-01', '2025-04-30'), null);
const monthEnd = relationshipCount('2024-01-31', '2024-02-29');
assert.equal(monthEnd.months, 1);
assert.equal(monthEnd.days, 0);
assert.equal(monthEnd.daysToNext, 0);
const leap = relationshipCount('2024-02-29', '2025-02-28');
assert.equal(leap.years, 1);
assert.equal(leap.daysToAnniversary, 0);
const ordinary = relationshipCount('2024-06-15', '2025-08-20');
assert.equal(ordinary.years, 1);
assert.equal(ordinary.months, 2);
assert.equal(ordinary.days, 5);
assert.equal(ordinary.nextAnniversary, '2026-06-15');
console.log('Anniversary calendar checks passed.');
