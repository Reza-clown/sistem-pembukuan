import {
  formatWibDateOnly,
  formatWibDateTimeDisplay,
  formatWibTimeOnly,
  getWibDateKey,
  getWibDateParts,
  toWibIsoString,
} from './transactionValidation.js';

const WEEKDAYS_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const WEEKDAYS_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const MONTHS_FULL_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTHS_FULL_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatWibDate(value, lang = 'ID') {
  return formatWibDateOnly(value, lang);
}

export function formatWibTime(value) {
  return formatWibTimeOnly(value);
}

export function formatWibDateTime(value, lang = 'ID') {
  return formatWibDateTimeDisplay(value, lang);
}

export function getTodayWibKey() {
  return getWibDateKey(new Date());
}

export function getCurrentMonthPeriodKey(date = new Date()) {
  const parts = getWibDateParts(date);
  return `${parts.year}-${parts.month}`;
}

export function getCurrentIsoNowWib() {
  return toWibIsoString();
}

export function formatShiftTimeRange(startTime, endTime) {
  if (!startTime || !endTime) return '-';
  return `${startTime} - ${endTime}`;
}

export function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function calculateShiftDurationHours(startTime, endTime, breakMinutes = 0) {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null) return 0;
  let diff = end - start;
  if (diff <= 0) {
    // Support overnight shifts crossing midnight.
    diff += 24 * 60;
  }
  const netMinutes = Math.max(0, diff - (Number(breakMinutes) || 0));
  return Math.round((netMinutes / 60) * 10) / 10;
}

export function isTimeRangeOverlapping(startA, endA, startB, endB) {
  const a1 = parseTimeToMinutes(startA);
  let a2 = parseTimeToMinutes(endA);
  const b1 = parseTimeToMinutes(startB);
  let b2 = parseTimeToMinutes(endB);

  if (a1 === null || a2 === null || b1 === null || b2 === null) {
    return false;
  }
  if (a2 <= a1) a2 += 24 * 60;
  if (b2 <= b1) b2 += 24 * 60;

  return a1 < b2 && b1 < a2;
}

export function addDaysToDateKey(dateKey, offsetDays) {
  const base = new Date(`${dateKey}T12:00:00+07:00`);
  if (Number.isNaN(base.getTime())) return dateKey;
  base.setDate(base.getDate() + offsetDays);
  return getWibDateKey(base);
}

export function getWeekDateKeys(anchorDateKey = getTodayWibKey()) {
  const anchor = new Date(`${anchorDateKey}T12:00:00+07:00`);
  if (Number.isNaN(anchor.getTime())) return [anchorDateKey];
  const dayOfWeek = anchor.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayKey = addDaysToDateKey(anchorDateKey, mondayOffset);
  return Array.from({ length: 7 }, (_, idx) => addDaysToDateKey(mondayKey, idx));
}

export function getMonthDateKeys(yearMonth = getCurrentMonthPeriodKey()) {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return [];
  const daysInMonth = new Date(year, month, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, idx) => {
    const day = String(idx + 1).padStart(2, '0');
    return `${yearStr}-${monthStr}-${day}`;
  });
}

export function formatWeekdayShort(dateKey, lang = 'ID') {
  const date = new Date(`${dateKey}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  const list = lang === 'ID' ? WEEKDAYS_ID : WEEKDAYS_EN;
  return list[date.getDay()].slice(0, 3);
}

export function formatDayNumber(dateKey) {
  const parts = String(dateKey || '').split('-');
  return parts[2] ? String(Number.parseInt(parts[2], 10)) : '';
}

export function formatMonthYearLabel(yearMonth = getCurrentMonthPeriodKey(), lang = 'ID') {
  const [yearStr, monthStr] = String(yearMonth).split('-');
  const monthIdx = Math.max(0, Math.min(11, Number.parseInt(monthStr, 10) - 1));
  const months = lang === 'ID' ? MONTHS_FULL_ID : MONTHS_FULL_EN;
  return `${months[monthIdx]} ${yearStr}`;
}

export function formatShortWibClock(isoString) {
  if (!isoString) return '-';
  const formatted = formatWibTimeOnly(isoString);
  return formatted === '-' ? '-' : formatted.replace(' WIB', '');
}
