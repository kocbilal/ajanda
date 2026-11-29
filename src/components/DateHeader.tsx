import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DaySummary } from '../types/agenda';
import {
  addDays,
  formatDayMonth,
  getRelativeDayLabel,
  getWeekdayName,
  getWeekdayShort,
  getWeekKeys,
  parseDateKey,
} from '../utils/date';

interface DateHeaderProps {
  viewDate: string;
  todayKey: string;
  dayRelation: 'past' | 'today' | 'future';
  onSelectDate: (dateKey: string) => void;
  getDaySummary: (dateKey: string) => DaySummary;
  onToggleCalendar: () => void;
}

export const DateHeader: React.FC<DateHeaderProps> = ({
  viewDate,
  todayKey,
  dayRelation,
  onSelectDate,
  getDaySummary,
  onToggleCalendar,
}) => {
  const weekKeys = useMemo(() => getWeekKeys(viewDate), [viewDate]);
  const titleText = formatDayMonth(viewDate);
  const weekdayText = getWeekdayName(viewDate);
  const relativeLabel = getRelativeDayLabel(viewDate, todayKey);
  const year = parseDateKey(viewDate).getFullYear();
  const todayYear = parseDateKey(todayKey).getFullYear();
  const todaySummary = getDaySummary(todayKey);

  return (
    <section className="date-header">
      <div className="date-header-top">
        <button
          type="button"
          className="date-title-trigger"
          data-calendar-trigger="true"
          onClick={onToggleCalendar}
          title="Takvimi aç"
        >
          <div className="date-title-row">
            <h1 className="date-title">
              {titleText}
              {year !== todayYear && <span className="date-year"> {year}</span>}
            </h1>
          </div>
          <div className="date-subtitle">
            <span>{weekdayText}</span>
            <span className="subtitle-sep">·</span>
            <span className={`relative-badge is-${dayRelation}`}>{relativeLabel}</span>
          </div>
        </button>

        <div className="date-nav-group" role="group" aria-label="Gün gezintisi">
          <button
            type="button"
            className="nav-seg-btn"
            onClick={() => onSelectDate(addDays(viewDate, -1))}
            title="Önceki gün (←)"
            aria-label="Önceki gün"
          >
            <ChevronLeft size={15} strokeWidth={2.2} />
          </button>

          <button
            type="button"
            className={`nav-seg-btn nav-today-btn ${dayRelation === 'today' ? 'is-current' : ''}`}
            onClick={() => onSelectDate(todayKey)}
            title="Bugüne git (T)"
          >
            <span>Bugün</span>
            {dayRelation !== 'today' && todaySummary.overdueCount > 0 && (
              <span className="today-alert-dot" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="nav-seg-btn"
            onClick={() => onSelectDate(addDays(viewDate, 1))}
            title="Sonraki gün (→)"
            aria-label="Sonraki gün"
          >
            <ChevronRight size={15} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="week-strip" role="tablist" aria-label="Haftalık gün seçici">
        {weekKeys.map((key) => {
          const isSelected = key === viewDate;
          const isToday = key === todayKey;
          const dayNum = parseDateKey(key).getDate();
          const summary = getDaySummary(key);

          const hasOverdue = summary.overdueCount > 0;
          const hasPending = summary.pendingCount > 0 && !hasOverdue;
          const hasCompleted = summary.completedCount > 0;

          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`week-day-pill ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
              onClick={() => onSelectDate(key)}
            >
              <span className="week-day-label">{getWeekdayShort(key)}</span>
              <span className="week-day-num">{dayNum}</span>
              <span className="week-day-dots" aria-hidden="true">
                {hasOverdue && <span className="dot dot-overdue" />}
                {hasPending && <span className="dot dot-pending" />}
                {hasCompleted && <span className="dot dot-done" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
