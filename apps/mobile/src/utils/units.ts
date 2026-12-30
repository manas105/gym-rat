export type WeightUnit = 'kg' | 'lb';

const KG_TO_LB = 2.2046226218;

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTHS_LONG = [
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
const WEEKDAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

// Pure-JS Indian number grouping (avoids Hermes Android Intl locale crashes)
function formatNumberSafe(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.round(n);
  const sign = rounded < 0 ? '-' : '';
  const digits = String(Math.abs(rounded));
  if (digits.length <= 3) return `${sign}${digits}`;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}${rest},${lastThree}`;
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${MONTHS_LONG[monthIndex] ?? ''} ${year}`;
}

export function formatDayNumber(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  return String(d.getDate());
}

export function formatWeekdayShort(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '';
  return WEEKDAYS_SHORT[d.getDay()] ?? '';
}

export function formatDayMonth(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()] ?? ''}`;
}

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  const num = Number(kg);
  if (!Number.isFinite(num)) return 0;
  if (unit === 'lb') return Math.round(num * KG_TO_LB * 2) / 2;
  return Math.round(num * 100) / 100;
}

export function displayToKg(value: number, unit: WeightUnit): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  if (unit === 'lb') return Math.round((num / KG_TO_LB) * 100) / 100;
  return Math.round(num * 100) / 100;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  const val = kgToDisplay(kg, unit);
  const rounded = Number.isInteger(val) ? String(val) : val.toFixed(1);
  return `${rounded} ${unit}`;
}

export function formatVolume(volumeKg: number, unit: WeightUnit): string {
  const num = Number(volumeKg);
  if (!Number.isFinite(num)) return `0 ${unit}`;
  const val = Math.round(unit === 'lb' ? num * KG_TO_LB : num);
  return `${formatNumberSafe(val)} ${unit}`;
}

export function estimate1RM(weight: number, reps: number): number {
  const w = Number(weight);
  if (!Number.isFinite(w) || w <= 0) return 0;
  const r = Math.max(1, Math.round(Number(reps) || 1));
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}
