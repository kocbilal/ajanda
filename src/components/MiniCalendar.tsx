import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DaySummary } from '../types/agenda';
import {
  getMonthGrid,
  MONTHS_TR,
  parseDateKey,
  WEEKDAYS_SHORT_MON_TR,
} from '../utils/date';

interface MiniCalendarProps {
  viewDate: string;
  todayKey: string;
  getDaySummary: (dateKey: string) => DaySummary;
  onSelectDate: (dateKey: string) => void;
  onClose: () => void;
}

export const MiniCalendar: React.FC<MiniCalendarProps> = ({
  viewDate,
  todayKey,
  getDaySummary,
  onSelectDate,
  onClose,
}) => {
  const initial = parseDateKey(viewDate);
  const [cursorYear, setCursorYear] = useState(initial.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(initial.getMonth());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = parseDateKey(viewDate);
    setCursorYear(d.getFullYear());
    setCursorMonth(d.getMonth());
  }, [viewDate]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-calendar-trigger]')) return;
      if (containerRef.current && !containerRef.current.contains(target)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const cells = useMemo(() => getMonthGrid(cursorYear, cursorMonth), [cursorYear, cursorMonth]);

  const prevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  return (
    <div className="mini-calendar-popover" ref={containerRef} role="dialog" aria-label="Aylık Takvim">
      <div className="cal-header">
        <span className="cal-month-title">
          {MONTHS_TR[cursorMonth]} {cursorYear}
        </span>
        <div className="cal-nav">
          <button
            type="button"
            className="cal-today-link"
            onClick={() => {
              onSelectDate(todayKey);
              onClose();
            }}
          >
            Bugün
          </button>
          <button type="button" className="cal-nav-btn" onClick={prevMonth} aria-label="Önceki ay">
            <ChevronLeft size={14} />
          </button>
          <button type="button" className="cal-nav-btn" onClick={nextMonth} aria-label="Sonraki ay">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="cal-weekdays">
        {WEEKDAYS_SHORT_MON_TR.map((wd) => (
          <span key={wd} className="cal-weekday">
            {wd}
          </span>
        ))}
      </div>

      <div className="cal-grid">
        {cells.map((cell) => {
          const isSelected = cell.key === viewDate;
          const isToday = cell.key === todayKey;
          const summary = getDaySummary(cell.key);
          const hasOverdue = summary.overdueCount > 0;
          const hasPending = summary.pendingCount > 0 && !hasOverdue;
          const hasCompleted = summary.completedCount > 0;

          return (
            <button
              key={cell.key}
              type="button"
              className={`cal-cell ${!cell.inMonth ? 'is-muted' : ''} ${isSelected ? 'is-selected' : ''} ${isToday ? 'is-today' : ''}`}
              onClick={() => {
                onSelectDate(cell.key);
                onClose();
              }}
            >
              <span className="cal-cell-num">{cell.day}</span>
              <span className="cal-cell-dots" aria-hidden="true">
                {hasOverdue && <span className="dot dot-overdue" />}
                {hasPending && <span className="dot dot-pending" />}
                {hasCompleted && <span className="dot dot-done" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="cal-legend">
        <span className="cal-legend-item">
          <span className="dot dot-overdue" /> Geciken
        </span>
        <span className="cal-legend-item">
          <span className="dot dot-pending" /> Planlı
        </span>
        <span className="cal-legend-item">
          <span className="dot dot-done" /> Tamamlanan
        </span>
      </div>
    </div>
  );
};
