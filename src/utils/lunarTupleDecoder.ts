import {getBikramiMonthMeta, TITHI_NAMES} from '../data/sambatData';
import type {LunarInfo, LunarPaksh} from '../data/types';

const DEG2RAD = Math.PI / 180;

/**
 * Compact serialized lunar tuple used by precomputed tables:
 * [tithiNumber, flags(bit0=Puranmashi, bit1=Masya), lunarMonthId, elongationCentideg, tithiEndsOffsetSec, sunriseOffsetSec]
 * where offsets are seconds relative to `${isoDate}T00:00:00Z`.
 */
export type CompactLunarTuple = readonly [number, number, number, number, number, number];

export function decodeCompactLunarTuple(isoDate: string, tuple: CompactLunarTuple): LunarInfo {
  const [tithiNumber, flags, lunarMonthId, elongCenti, tithiEndSec, sunriseSec] = tuple;
  const midnightMs = Date.parse(`${isoDate}T00:00:00Z`);
  const isPuranmashi = (flags & 1) !== 0;
  const isMasya = (flags & 2) !== 0;
  const isSudhi = tithiNumber <= 15;
  const paksh: LunarPaksh = isSudhi ? 'Sudhi' : 'Vadhi';
  const pakshPa = isSudhi ? 'ਸੁਦੀ' : 'ਵਦੀ';
  const pakshDay = isSudhi ? tithiNumber : tithiNumber - 15;

  const isEkadashi = pakshDay === 11;
  const isAshtami = pakshDay === 8;
  const isPanchmi = pakshDay === 5;
  const isSpecialLunar = isPuranmashi || isMasya || isEkadashi || isAshtami || isPanchmi;

  const tithiMeta = TITHI_NAMES[pakshDay - 1];
  let tithiNameEn = tithiMeta.en;
  let tithiNamePa = tithiMeta.pa;
  let shortTithiEn = `${paksh} ${pakshDay}`;
  let shortTithiPa = `${pakshPa} ${tithiMeta.shortPa.split(' ')[0]}`;

  if (isPuranmashi) {
    tithiNameEn = 'Puranmashi';
    tithiNamePa = 'ਪੂਰਨਮਾਸ਼ੀ';
    shortTithiEn = 'Puranmashi';
    shortTithiPa = 'ਪੂਰਨਮਾਸ਼ੀ';
  } else if (isMasya) {
    tithiNameEn = 'Masya';
    tithiNamePa = 'ਮੱਸਿਆ';
    shortTithiEn = 'Masya';
    shortTithiPa = 'ਮੱਸਿਆ';
  } else if (tithiNumber === 15) {
    tithiNameEn = 'Chaudas / Puranmashi Aarambh';
    tithiNamePa = 'ਚੌਦਸ / ਪੂਰਨਮਾਸ਼ੀ ਆਰੰਭ';
    shortTithiEn = 'Sudhi 14–15';
    shortTithiPa = 'ਸੁਦੀ ੧੪-੧੫';
  } else if (tithiNumber === 30) {
    tithiNameEn = 'Chaudas / Masya Aarambh';
    tithiNamePa = 'ਚੌਦਸ / ਮੱਸਿਆ ਆਰੰਭ';
    shortTithiEn = 'Vadhi 14–15';
    shortTithiPa = 'ਵਦੀ ੧੪-੧੫';
  } else if (isEkadashi) {
    shortTithiEn = `${paksh} 11 · Ekadashi`;
    shortTithiPa = `${pakshPa} ੧੧ · ਇਕਾਦਸ਼ੀ`;
  } else if (isAshtami) {
    shortTithiEn = `${paksh} 8 · Ashtami`;
    shortTithiPa = `${pakshPa} ੮ · ਅਸ਼ਟਮੀ`;
  } else if (isPanchmi) {
    shortTithiEn = `${paksh} 5 · Panchmi`;
    shortTithiPa = `${pakshPa} ੫ · ਪੰਚਮੀ`;
  }

  const lunarMonthMeta = getBikramiMonthMeta(lunarMonthId);
  const elongationDeg = elongCenti / 100;
  const illumination = (1 - Math.cos(elongationDeg * DEG2RAD)) / 2;

  return {
    tithiNumber,
    paksh,
    pakshPa,
    pakshDay,
    tithiNameEn,
    tithiNamePa,
    shortTithiEn,
    shortTithiPa,
    lunarMonthId,
    lunarMonthEn: lunarMonthMeta.nameEn,
    lunarMonthPa: lunarMonthMeta.namePa,
    isPuranmashi,
    isMasya,
    isEkadashi,
    isAshtami,
    isPanchmi,
    isSpecialLunar,
    elongationDeg,
    illumination,
    tithiEndsAtUtc: new Date(midnightMs + tithiEndSec * 1000).toISOString(),
    amritsarSunriseUtc: new Date(midnightMs + sunriseSec * 1000).toISOString(),
  };
}
