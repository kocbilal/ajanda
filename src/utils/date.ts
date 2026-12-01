export const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

export const MONTHS_SHORT_TR = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
] as const;

export const WEEKDAYS_TR = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

/** Monday-first short weekday names */
export const WEEKDAYS_SHORT_MON_TR = [
  'Pzt',
  'Sal',
  'Çar',
  'Per',
  'Cum',
  'Cmt',
  'Paz',
] as const;

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

/** Parse YYYY-MM-DD to local noon to avoid any DST midnight shifts. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return formatDateKey(d);
}

/** Positive if `a` is after `b`. */
export function diffDays(a: string, b: string): number {
  const ms = parseDateKey(a).getTime() - parseDateKey(b).getTime();
  return Math.round(ms / 86_400_000);
}

export function formatDayMonth(key: string): string {
  const d = parseDateKey(key);
  return `${d.getDate()} ${MONTHS_TR[d.getMonth()]}`;
}

export function formatShortDayMonth(key: string): string {
  const d = parseDateKey(key);
  return `${d.getDate()} ${MONTHS_SHORT_TR[d.getMonth()]}`;
}

export function formatFullDate(key: string): string {
  const d = parseDateKey(key);
  return `${d.getDate()} ${MONTHS_TR[d.getMonth()]} ${d.getFullYear()}`;
}

export function getWeekdayName(key: string): string {
  const d = parseDateKey(key);
  return WEEKDAYS_TR[d.getDay()];
}

export function getWeekdayShort(key: string): string {
  const d = parseDateKey(key);
  const monIndex = (d.getDay() + 6) % 7;
  return WEEKDAYS_SHORT_MON_TR[monIndex];
}

export function getRelativeDayLabel(viewDate: string, todayKey: string): string {
  const delta = diffDays(viewDate, todayKey);
  if (delta === 0) return 'Bugün';
  if (delta === -1) return 'Dün';
  if (delta === 1) return 'Yarın';
  if (delta < -1) return `${Math.abs(delta)} gün önce`;
  return `${delta} gün sonra`;
}

export function formatTimeFromISO(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Returns 7 date keys (Monday..Sunday) for the week containing `anchorKey`. */
export function getWeekKeys(anchorKey: string): string[] {
  const d = parseDateKey(anchorKey);
  const monOffset = (d.getDay() + 6) % 7;
  const monday = new Date(d);
  monday.setDate(d.getDate() - monOffset);
  const keys: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    keys.push(formatDateKey(cur));
  }
  return keys;
}

export interface CalendarCell {
  key: string;
  day: number;
  inMonth: boolean;
}

/** Returns a 42-cell (6x7, Monday-first) month grid for (year, month 0..11). */
export function getMonthGrid(year: number, month: number): CalendarCell[] {
  const firstOfMonth = new Date(year, month, 1, 12, 0, 0);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // 0=Mon..6=Sun
  const gridStart = new Date(year, month, 1 - startOffset, 12, 0, 0);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cur = new Date(gridStart);
    cur.setDate(gridStart.getDate() + i);
    cells.push({
      key: formatDateKey(cur),
      day: cur.getDate(),
      inMonth: cur.getMonth() === month,
    });
  }
  return cells;
}

/** Get Monday of next week relative to `todayKey`. */
export function getNextMonday(todayKey: string): string {
  const d = parseDateKey(todayKey);
  const day = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  const daysUntilMon = day === 0 ? 1 : 8 - day;
  return addDays(todayKey, daysUntilMon);
}

export interface DeadlineInfo {
  remainingDays: number;
  label: string;
  shortLabel: string;
  urgency: 'calm' | 'soon' | 'urgent';
}

export function getDeadlineInfo(deadlineDate: string, refDate: string): DeadlineInfo {
  const remainingDays = diffDays(deadlineDate, refDate);
  if (remainingDays > 2) {
    return {
      remainingDays,
      label: `${remainingDays} gün kaldı`,
      shortLabel: `${remainingDays}g kaldı`,
      urgency: 'calm',
    };
  }
  if (remainingDays === 2) {
    return {
      remainingDays,
      label: '2 gün kaldı',
      shortLabel: '2g kaldı',
      urgency: 'soon',
    };
  }
  if (remainingDays === 1) {
    return {
      remainingDays,
      label: 'Yarın son gün',
      shortLabel: 'Yarın son',
      urgency: 'soon',
    };
  }
  if (remainingDays === 0) {
    return {
      remainingDays,
      label: 'Bugün son gün',
      shortLabel: 'Son gün',
      urgency: 'urgent',
    };
  }
  const late = Math.abs(remainingDays);
  return {
    remainingDays,
    label: `Son tarih ${late}g geçti`,
    shortLabel: `${late}g geçti`,
    urgency: 'urgent',
  };
}
