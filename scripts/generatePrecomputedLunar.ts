import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {
  computeLunarInfoForDate,
  encodeLunarInfoToCompact,
  type CompactLunarTuple,
} from '../src/utils/astronomy';

function addDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

const START_ISO = '2025-03-01';
const END_ISO = '2028-04-20';
const SAMBAT_2083_START = '2026-03-01';
const SAMBAT_2083_END = '2027-04-20';
const ACTIVE_START = '2026-12-10';
const ACTIVE_END = '2027-01-27';

const table: Record<string, CompactLunarTuple> = {};
const table2083Active: Record<string, CompactLunarTuple> = {};
const table2083Outer: Record<string, CompactLunarTuple> = {};
let cursor = START_ISO;
let count = 0;
let countActive = 0;
let countOuter = 0;

while (cursor <= END_ISO) {
  const info = computeLunarInfoForDate(cursor);
  const encoded = encodeLunarInfoToCompact(cursor, info);
  table[cursor] = encoded;
  count += 1;
  if (cursor >= ACTIVE_START && cursor <= ACTIVE_END) {
    table2083Active[cursor] = encoded;
    countActive += 1;
  } else if (cursor >= SAMBAT_2083_START && cursor <= SAMBAT_2083_END) {
    table2083Outer[cursor] = encoded;
    countOuter += 1;
  }
  cursor = addDays(cursor, 1);
}

const outputPath = resolve(process.cwd(), 'src/data/precomputedLunar2082_2084.ts');
const fileContent = `import type {CompactLunarTuple} from '../utils/astronomy';

/**
 * Build-time precomputed Puratan lunar tithi lookup table for Sambat 2082–2084 (${START_ISO} to ${END_ISO}).
 * Eliminates synchronous Meeus astronomical loops on initial mount so TBT stays near zero.
 * Dates outside this window fall back automatically to the perpetual Meeus engine in astronomy.ts.
 */
export const PRECOMPUTED_LUNAR_2082_2084: Readonly<Record<string, CompactLunarTuple>> = ${JSON.stringify(table)};
`;

writeFileSync(outputPath, fileContent, 'utf8');
console.log(`Generated ${count} precomputed lunar entries -> ${outputPath}`);

const outputPath2083 = resolve(process.cwd(), 'src/data/precomputedLunar2083.ts');
const fileContent2083 = `import type {CompactLunarTuple} from '../utils/lunarTupleDecoder';

/**
 * Eager active-window precomputed Puratan lunar tithi lookup table (${ACTIVE_START} to ${ACTIVE_END})
 * covering Poh 2083, adjacent grid padding, and the 35-day upcoming milestones window.
 * Remaining Sambat 2083 dates are lazy-loaded via precomputedLunar2083Outer.ts.
 */
export const PRECOMPUTED_LUNAR_2083: Readonly<Record<string, CompactLunarTuple>> = ${JSON.stringify(table2083Active)};
`;

writeFileSync(outputPath2083, fileContent2083, 'utf8');
console.log(`Generated ${countActive} active precomputed lunar entries -> ${outputPath2083}`);

const outputPath2083Outer = resolve(process.cwd(), 'src/data/precomputedLunar2083Outer.ts');
const fileContent2083Outer = `import type {CompactLunarTuple} from '../utils/lunarTupleDecoder';

/**
 * Lazy-loaded remaining Sambat 2083 precomputed lunar tithi entries outside ${ACTIVE_START}..${ACTIVE_END}.
 */
export const PRECOMPUTED_LUNAR_2083_OUTER: Readonly<Record<string, CompactLunarTuple>> = ${JSON.stringify(table2083Outer)};
`;

writeFileSync(outputPath2083Outer, fileContent2083Outer, 'utf8');
console.log(`Generated ${countOuter} outer Sambat 2083 lunar entries -> ${outputPath2083Outer}`);
