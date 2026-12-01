import React from 'react';
import { Check, CheckCircle2, Clock, Hourglass, Plus } from 'lucide-react';
import { AgendaItem, Category } from '../types/agenda';
import { diffDays, getDeadlineInfo } from '../utils/date';

interface CompactDashboardProps {
  todayKey: string;
  overdue: AgendaItem[];
  pending: AgendaItem[];
  completed: AgendaItem[];
  categoryMap: Map<string, Category>;
  onToggleCompleteToday: (id: string) => void;
  onExpand: () => void;
  onExpandAndAdd: () => void;
}

export const CompactDashboard: React.FC<CompactDashboardProps> = ({
  todayKey,
  overdue,
  pending,
  completed,
  categoryMap,
  onToggleCompleteToday,
  onExpand,
  onExpandAndAdd,
}) => {
  const overdueCount = overdue.length;
  const pendingCount = pending.length;
  const completedCount = completed.length;
  const totalCount = overdueCount + pendingCount + completedCount;
  const ratio = totalCount > 0 ? completedCount / totalCount : 1;

  const r = 13;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - ratio);

  // Pick top urgent task to surface on the floating dashboard
  const nextTask = overdue[0] ?? pending[0] ?? null;
  const nextDeadline = nextTask?.deadlineDate
    ? getDeadlineInfo(nextTask.deadlineDate, todayKey)
    : null;
  const nextDelay =
    nextTask && !nextDeadline && nextTask.scheduledDate < todayKey
      ? diffDays(todayKey, nextTask.scheduledDate)
      : 0;
  const nextCat = nextTask?.categoryId ? categoryMap.get(nextTask.categoryId) : undefined;

  return (
    <div className="compact-dashboard">
      <div className="dash-top-row">
        <div className="dash-progress-wrap" onClick={onExpand} title="Ajandayı genişlet">
          <div className="dash-ring-box">
            <svg width="34" height="34" viewBox="0 0 34 34" className="dash-ring-svg">
              <circle className="dash-ring-track" cx="17" cy="17" r={r} />
              <circle
                className="dash-ring-fill"
                cx="17"
                cy="17"
                r={r}
                strokeDasharray={c}
                strokeDashoffset={offset}
              />
            </svg>
            <span className="dash-ring-label">
              {totalCount > 0 ? `${completedCount}/${totalCount}` : '✓'}
            </span>
          </div>

          <div className="dash-stats">
            {overdueCount > 0 && (
              <span className="dash-stat-pill is-overdue">
                <span className="dash-stat-num">{overdueCount}</span> geciken
              </span>
            )}
            <span className="dash-stat-pill is-pending">
              <span className="dash-stat-num">{pendingCount}</span> bugün
            </span>
            <span className="dash-stat-pill is-done">
              <span className="dash-stat-num">{completedCount}</span> bitti
            </span>
          </div>
        </div>

        <button
          type="button"
          className="dash-quick-add-btn"
          onClick={onExpandAndAdd}
          title="Genişlet ve yeni madde ekle"
          aria-label="Yeni madde ekle"
        >
          <Plus size={14} strokeWidth={2.4} />
        </button>
      </div>

      <div className="dash-next-card">
        {nextTask ? (
          <>
            <button
              type="button"
              className={`task-checkbox dash-checkbox ${
                nextDelay >= 3
                  ? 'is-ring-red'
                  : nextDelay > 0 || nextTask.flagged
                    ? 'is-ring-amber'
                    : ''
              }`}
              onClick={() => onToggleCompleteToday(nextTask.id)}
              title="Tamamlandı olarak işaretle"
              aria-label="Tamamlandı olarak işaretle"
            >
              {nextTask.completedDate && <Check size={11} strokeWidth={3} />}
            </button>

            <button type="button" className="dash-next-content" onClick={onExpand}>
              <span className="dash-next-title">{nextTask.title}</span>
              <span className="dash-next-meta">
                {nextDeadline ? (
                  <span className={`deadline-mini is-${nextDeadline.urgency}`}>
                    <Hourglass size={9} strokeWidth={2.5} /> {nextDeadline.shortLabel}
                  </span>
                ) : (
                  nextDelay > 0 && (
                    <span className={`delay-mini ${nextDelay >= 3 ? 'is-severe' : ''}`}>
                      <Clock size={9} strokeWidth={2.5} /> {nextDelay}g
                    </span>
                  )
                )}
                {nextCat && (
                  <span className="dash-cat-dot" style={{ background: nextCat.color }} title={nextCat.name} />
                )}
              </span>
            </button>
          </>
        ) : (
          <button type="button" className="dash-all-clear" onClick={onExpand}>
            <CheckCircle2 size={14} className="c-done" />
            <span>Bugünkü tüm işler tamamlandı</span>
          </button>
        )}
      </div>
    </div>
  );
};
