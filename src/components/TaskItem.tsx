import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Flag,
  Hourglass,
  MessageSquarePlus,
  SendHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { AgendaItem, Category } from '../types/agenda';
import {
  addDays,
  diffDays,
  formatFullDate,
  formatShortDayMonth,
  formatTimeFromISO,
  getDeadlineInfo,
  getNextMonday,
} from '../utils/date';

interface TaskItemProps {
  item: AgendaItem;
  todayKey: string;
  viewDate: string;
  variant: 'overdue' | 'pending' | 'completed';
  categories: Category[];
  categoryMap: Map<string, Category>;
  onToggleComplete: (id: string) => void;
  onUpdate: (
    id: string,
    patch: Partial<
      Pick<AgendaItem, 'title' | 'flagged' | 'scheduledDate' | 'deadlineDate' | 'categoryId'>
    >
  ) => void;
  onAddNote: (itemId: string, text: string, dateKey?: string) => void;
  onUpdateNote: (itemId: string, noteId: string, text: string, dateKey?: string) => void;
  onDeleteNote: (itemId: string, noteId: string) => void;
  onReschedule: (id: string, newDate: string) => void;
  onPostponeNextDay: (id: string) => void;
  onDelete: (id: string) => void;
  onNavigateDate: (dateKey: string) => void;
}

export const TaskItem: React.FC<TaskItemProps> = ({
  item,
  todayKey,
  viewDate,
  variant,
  categories,
  categoryMap,
  onToggleComplete,
  onUpdate,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onReschedule,
  onPostponeNextDay,
  onDelete,
  onNavigateDate,
}) => {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(item.title);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [newNoteText, setNewNoteText] = useState('');
  const [newNoteDate, setNewNoteDate] = useState(todayKey);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [deadlineOpen, setDeadlineOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);

  const editInputRef = useRef<HTMLInputElement>(null);
  const newNoteInputRef = useRef<HTMLInputElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNewNoteDate(viewDate <= todayKey ? viewDate : todayKey);
  }, [viewDate, todayKey]);

  useEffect(() => {
    if (editing) {
      setEditTitle(item.title);
      requestAnimationFrame(() => editInputRef.current?.focus());
    }
  }, [editing, item.title]);

  useEffect(() => {
    if (!rescheduleOpen && !deadlineOpen && !catMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setRescheduleOpen(false);
        setDeadlineOpen(false);
        setCatMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [rescheduleOpen, deadlineOpen, catMenuOpen]);

  const sortedNotes = useMemo(() => {
    const list = item.notes ?? [];
    return [...list].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [item.notes]);

  const isCompletedOnOrBeforeView =
    variant === 'completed' || (item.completedDate !== null && item.completedDate <= viewDate);
  const completedLater = item.completedDate !== null && item.completedDate > viewDate;

  // Delay relative to the currently viewed day!
  // On intermediate days (e.g. day 1, 2, 3, 4), accurately shows 1g, 2g, 3g, 4g gecikti!
  const delayDays =
    variant === 'overdue'
      ? Math.max(0, diffDays(viewDate, item.scheduledDate))
      : variant === 'completed' && item.completedDate
        ? Math.max(0, diffDays(item.completedDate, item.scheduledDate))
        : 0;

  const isSevereDelay = delayDays >= 3;
  const completedTime = formatTimeFromISO(item.completedAt);
  const category = item.categoryId ? categoryMap.get(item.categoryId) : undefined;
  const latestNote = sortedNotes.length > 0 ? sortedNotes[sortedNotes.length - 1] : null;
  const deadlineInfo =
    item.deadlineDate && !isCompletedOnOrBeforeView
      ? getDeadlineInfo(item.deadlineDate, viewDate)
      : null;

  const saveEdit = () => {
    const trimmed = editTitle.trim();
    if (trimmed) {
      onUpdate(item.id, { title: trimmed });
    }
    setEditing(false);
  };

  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    onAddNote(item.id, newNoteText, newNoteDate);
    setNewNoteText('');
    newNoteInputRef.current?.focus();
  };

  const openTimelineAndFocus = () => {
    setTimelineOpen(true);
    requestAnimationFrame(() => newNoteInputRef.current?.focus());
  };

  const tomorrowKey = addDays(todayKey, 1);
  const nextMondayKey = getNextMonday(todayKey);
  const nextDayTarget = addDays(viewDate > todayKey ? viewDate : todayKey, 1);
  const nextDayTooltip =
    nextDayTarget === tomorrowKey
      ? `Yarına gönder (${formatShortDayMonth(nextDayTarget)})`
      : `Ertesi güne gönder (${formatShortDayMonth(nextDayTarget)})`;

  const hasMetaBadges =
    Boolean(category) ||
    Boolean(deadlineInfo) ||
    (variant === 'overdue' && delayDays > 0) ||
    completedLater ||
    (variant === 'completed' &&
      (delayDays > 0 ||
        Boolean(item.deadlineDate) ||
        Boolean(completedTime) ||
        item.completedDate !== viewDate)) ||
    sortedNotes.length > 0;

  return (
    <div
      className={`task-item is-${variant} ${isCompletedOnOrBeforeView ? 'is-completed' : ''} ${
        rescheduleOpen || deadlineOpen || catMenuOpen ? 'has-open-menu' : ''
      } ${timelineOpen ? 'is-expanded' : ''}`}
    >
      <div className="task-item-main">
      <button
        type="button"
        className={`task-checkbox ${isCompletedOnOrBeforeView ? 'is-checked' : ''} ${
          deadlineInfo
            ? deadlineInfo.urgency === 'urgent'
              ? 'is-ring-red'
              : deadlineInfo.urgency === 'soon'
                ? 'is-ring-amber'
                : item.flagged
                  ? 'is-ring-amber'
                  : ''
            : variant === 'overdue'
              ? isSevereDelay
                ? 'is-ring-red'
                : 'is-ring-amber'
              : item.flagged
                ? 'is-ring-amber'
                : ''
        }`}
        onClick={() => onToggleComplete(item.id)}
        aria-label={
          isCompletedOnOrBeforeView ? 'Tamamlandı işaretini kaldır' : 'Tamamlandı olarak işaretle'
        }
      >
        {isCompletedOnOrBeforeView && <Check size={12} strokeWidth={3} />}
      </button>

      <div className="task-body">
        {editing ? (
          <div className="task-edit-box">
            <input
              ref={editInputRef}
              type="text"
              className="task-edit-title"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveEdit();
                if (e.key === 'Escape') setEditing(false);
              }}
            />
            <div className="task-edit-actions">
              <button type="button" className="mini-btn-ghost" onClick={() => setEditing(false)}>
                Vazgeç
              </button>
              <button type="button" className="mini-btn-primary" onClick={saveEdit}>
                Kaydet
              </button>
            </div>
          </div>
        ) : (
          <div className="task-content">
            <div className="task-title-line" onClick={() => setEditing(true)}>
              <span className="task-title">{item.title}</span>
              {item.flagged && !isCompletedOnOrBeforeView && (
                <Flag size={11} className="task-flag-inline" fill="currentColor" />
              )}
            </div>

            {hasMetaBadges && (
              <div className="task-meta-row">
                {category && (
                  <span
                    className="cat-badge"
                    style={{
                      background: `${category.color}1a`,
                      color: category.color,
                    }}
                  >
                    <span className="cat-dot-sm" style={{ background: category.color }} />
                    <span>{category.name}</span>
                  </span>
                )}

                {/* Deadline countdown replaces elapsed-delay badge when a deadline is set */}
                {deadlineInfo && item.deadlineDate && (
                  <span
                    className={`deadline-badge is-${deadlineInfo.urgency}`}
                    title={`Son tarih: ${formatFullDate(item.deadlineDate)} (${deadlineInfo.label}) · Eklenme: ${formatFullDate(item.scheduledDate)}`}
                  >
                    <Hourglass size={10} strokeWidth={2.4} />
                    <span>{deadlineInfo.label}</span>
                    <span className="delay-origin">· {formatShortDayMonth(item.deadlineDate)}</span>
                  </span>
                )}

                {!deadlineInfo && variant === 'overdue' && delayDays > 0 && (
                  <span
                    className={`delay-badge ${isSevereDelay ? 'is-severe' : 'is-mild'}`}
                    title={`${formatFullDate(item.scheduledDate)} tarihinden beri listede (${delayDays} gün gecikti)`}
                  >
                    <Clock size={10} strokeWidth={2.4} />
                    <span>{delayDays} gün gecikti</span>
                    <span className="delay-origin">· {formatShortDayMonth(item.scheduledDate)}</span>
                  </span>
                )}

                {completedLater && item.completedDate && (
                  <button
                    type="button"
                    className="meta-link-pill"
                    onClick={() => onNavigateDate(item.completedDate!)}
                  >
                    <span>{formatShortDayMonth(item.completedDate)} tarihinde yapıldı</span>
                    <ArrowUpRight size={10} />
                  </button>
                )}

                {variant === 'completed' && item.deadlineDate && (
                  <span
                    className="meta-pill is-subtle"
                    title={`Son tarih: ${formatFullDate(item.deadlineDate)}`}
                  >
                    Son: {formatShortDayMonth(item.deadlineDate)}
                  </span>
                )}

                {variant === 'completed' && !item.deadlineDate && delayDays > 0 && (
                  <span
                    className="meta-pill is-subtle"
                    title={`${formatFullDate(item.scheduledDate)} tarihinde eklendi, ${delayDays} gün sonra tamamlandı`}
                  >
                    {formatShortDayMonth(item.scheduledDate)} · {delayDays}g sonra
                  </span>
                )}

                {variant === 'completed' &&
                  item.completedDate &&
                  item.completedDate !== viewDate && (
                    <button
                      type="button"
                      className="meta-link-pill"
                      onClick={() => onNavigateDate(item.completedDate!)}
                    >
                      <span>{formatShortDayMonth(item.completedDate)} tarihinde yapıldı</span>
                      <ArrowUpRight size={10} />
                    </button>
                  )}

                {variant === 'completed' && completedTime && (
                  <span className="meta-time">{completedTime}</span>
                )}

                {sortedNotes.length > 0 && (
                  <button
                    type="button"
                    className={`timeline-toggle-pill ${timelineOpen ? 'is-open' : ''}`}
                    onClick={() => setTimelineOpen((v) => !v)}
                    title={timelineOpen ? 'İlerleme geçmişini gizle' : 'İlerleme geçmişini genişlet'}
                  >
                    {timelineOpen ? (
                      <ChevronDown size={11} strokeWidth={2.4} />
                    ) : (
                      <ChevronRight size={11} strokeWidth={2.4} />
                    )}
                    <span>{sortedNotes.length} not</span>
                  </button>
                )}
              </div>
            )}

            {/* Collapsed latest note teaser */}
            {!timelineOpen && latestNote && (
              <button
                type="button"
                className="timeline-preview-line"
                onClick={() => setTimelineOpen(true)}
                title="Zaman çizelgesini aç"
              >
                <span className="timeline-preview-date">
                  {formatShortDayMonth(latestNote.date)}:
                </span>
                <span className="timeline-preview-text">{latestNote.text}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {!editing && (
        <div className="task-actions" ref={actionMenuRef}>
          {!isCompletedOnOrBeforeView && (
            <button
              type="button"
              className="row-action-btn is-next-day"
              onClick={() => onPostponeNextDay(item.id)}
              title={nextDayTooltip}
              aria-label={nextDayTooltip}
            >
              <ArrowRight size={13} strokeWidth={2.2} />
            </button>
          )}

          <button
            type="button"
            className={`row-action-btn ${timelineOpen ? 'is-accent-active' : ''}`}
            onClick={() => (timelineOpen ? setTimelineOpen(false) : openTimelineAndFocus())}
            title="İlerleme notu ekle / zaman çizelgesi"
            aria-label="İlerleme notları"
          >
            <MessageSquarePlus size={13} strokeWidth={2} />
          </button>

          <div className="reschedule-wrap">
            <button
              type="button"
              className="row-action-btn"
              onClick={() => {
                setCatMenuOpen((v) => !v);
                setRescheduleOpen(false);
                setDeadlineOpen(false);
              }}
              title="Kategori seç"
              aria-label="Kategori"
            >
              <Tag size={13} strokeWidth={2} />
            </button>

            {catMenuOpen && (
              <div className="mini-dropdown align-right">
                <button
                  type="button"
                  className={`dropdown-item ${!item.categoryId ? 'is-active' : ''}`}
                  onClick={() => {
                    onUpdate(item.id, { categoryId: null });
                    setCatMenuOpen(false);
                  }}
                >
                  <span>Kategorisiz</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`dropdown-item ${item.categoryId === cat.id ? 'is-active' : ''}`}
                    onClick={() => {
                      onUpdate(item.id, { categoryId: cat.id });
                      setCatMenuOpen(false);
                    }}
                  >
                    <span className="dropdown-icon-label">
                      <span className="cat-dot" style={{ background: cat.color }} />
                      <span>{cat.name}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="reschedule-wrap">
            <button
              type="button"
              className={`row-action-btn ${item.deadlineDate ? 'is-deadline-active' : ''}`}
              onClick={() => {
                setDeadlineOpen((v) => !v);
                setRescheduleOpen(false);
                setCatMenuOpen(false);
              }}
              title={
                item.deadlineDate
                  ? `Son tarih: ${formatShortDayMonth(item.deadlineDate)} (değiştir)`
                  : 'Son tarih (Deadline) ekle'
              }
              aria-label="Deadline belirle"
            >
              <Hourglass size={12.5} strokeWidth={2} />
            </button>

            {deadlineOpen && (
              <div className="mini-dropdown align-right">
                <button
                  type="button"
                  className={`dropdown-item ${item.deadlineDate === todayKey ? 'is-active' : ''}`}
                  onClick={() => {
                    onUpdate(item.id, { deadlineDate: todayKey });
                    setDeadlineOpen(false);
                  }}
                >
                  <span>Bugün</span>
                  <span className="dropdown-meta">{formatShortDayMonth(todayKey)}</span>
                </button>
                <button
                  type="button"
                  className={`dropdown-item ${item.deadlineDate === tomorrowKey ? 'is-active' : ''}`}
                  onClick={() => {
                    onUpdate(item.id, { deadlineDate: tomorrowKey });
                    setDeadlineOpen(false);
                  }}
                >
                  <span>Yarın</span>
                  <span className="dropdown-meta">{formatShortDayMonth(tomorrowKey)}</span>
                </button>
                <button
                  type="button"
                  className={`dropdown-item ${item.deadlineDate === addDays(todayKey, 3) ? 'is-active' : ''}`}
                  onClick={() => {
                    onUpdate(item.id, { deadlineDate: addDays(todayKey, 3) });
                    setDeadlineOpen(false);
                  }}
                >
                  <span>3 gün sonra</span>
                  <span className="dropdown-meta">{formatShortDayMonth(addDays(todayKey, 3))}</span>
                </button>
                <button
                  type="button"
                  className={`dropdown-item ${item.deadlineDate === addDays(todayKey, 7) ? 'is-active' : ''}`}
                  onClick={() => {
                    onUpdate(item.id, { deadlineDate: addDays(todayKey, 7) });
                    setDeadlineOpen(false);
                  }}
                >
                  <span>1 hafta sonra</span>
                  <span className="dropdown-meta">{formatShortDayMonth(addDays(todayKey, 7))}</span>
                </button>
                <div className="dropdown-divider" />
                <label className="dropdown-date-picker">
                  <span>Son gün...</span>
                  <input
                    type="date"
                    value={item.deadlineDate ?? todayKey}
                    onChange={(e) => {
                      if (e.target.value) {
                        onUpdate(item.id, { deadlineDate: e.target.value });
                        setDeadlineOpen(false);
                      }
                    }}
                  />
                </label>
                {item.deadlineDate && (
                  <>
                    <div className="dropdown-divider" />
                    <button
                      type="button"
                      className="dropdown-item is-danger-text"
                      onClick={() => {
                        onUpdate(item.id, { deadlineDate: null });
                        setDeadlineOpen(false);
                      }}
                    >
                      <span className="dropdown-icon-label">
                        <X size={12} /> Deadline kaldır
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="reschedule-wrap">
            <button
              type="button"
              className="row-action-btn"
              onClick={() => {
                setRescheduleOpen((v) => !v);
                setDeadlineOpen(false);
                setCatMenuOpen(false);
              }}
              title="Tarihi değiştir / Ertele"
              aria-label="Tarihi değiştir"
            >
              <CalendarDays size={13} strokeWidth={2} />
            </button>

            {rescheduleOpen && (
              <div className="mini-dropdown align-right">
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    onReschedule(item.id, todayKey);
                    setRescheduleOpen(false);
                  }}
                >
                  <span>Bugüne al</span>
                  <span className="dropdown-meta">{formatShortDayMonth(todayKey)}</span>
                </button>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    onReschedule(item.id, tomorrowKey);
                    setRescheduleOpen(false);
                  }}
                >
                  <span>Yarına ertele</span>
                  <span className="dropdown-meta">{formatShortDayMonth(tomorrowKey)}</span>
                </button>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    onReschedule(item.id, nextMondayKey);
                    setRescheduleOpen(false);
                  }}
                >
                  <span>Gelecek Pzt</span>
                  <span className="dropdown-meta">{formatShortDayMonth(nextMondayKey)}</span>
                </button>
                <div className="dropdown-divider" />
                <label className="dropdown-date-picker">
                  <span>Tarih seç...</span>
                  <input
                    type="date"
                    value={item.scheduledDate}
                    onChange={(e) => {
                      if (e.target.value) {
                        onReschedule(item.id, e.target.value);
                        setRescheduleOpen(false);
                      }
                    }}
                  />
                </label>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`row-action-btn ${item.flagged ? 'is-flagged' : ''}`}
            onClick={() => onUpdate(item.id, { flagged: !item.flagged })}
            title={item.flagged ? 'İşareti kaldır' : 'Önemli'}
            aria-label="Önemli işaretle"
          >
            <Flag size={13} strokeWidth={2} fill={item.flagged ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            className="row-action-btn is-danger"
            onClick={() => onDelete(item.id)}
            title="Sil"
            aria-label="Sil"
          >
            <Trash2 size={13} strokeWidth={2} />
          </button>
        </div>
      )}
      </div>

      {/* Full-width Expanded Vertical Dated Progress Timeline */}
      {!editing && timelineOpen && (
        <div className="timeline-panel">
          {sortedNotes.length > 0 ? (
            <div className="timeline-list">
              {sortedNotes.map((entry, idx) => {
                const isLatest = idx === sortedNotes.length - 1;
                const isEditingEntry = editingNoteId === entry.id;
                const timeStr = formatTimeFromISO(entry.createdAt);

                return (
                  <div
                    key={entry.id}
                    className={`timeline-entry ${isLatest ? 'is-latest' : ''}`}
                  >
                    <div className="timeline-rail" aria-hidden="true">
                      <span className="timeline-node" />
                      {!isLatest && <span className="timeline-line" />}
                    </div>

                    <div className="timeline-entry-body">
                      <div className="timeline-entry-head">
                        <span className="timeline-entry-date">
                          {entry.date === todayKey
                            ? 'Bugün'
                            : formatShortDayMonth(entry.date)}
                          {timeStr && <span className="timeline-entry-time"> · {timeStr}</span>}
                        </span>

                        {!isEditingEntry && (
                          <button
                            type="button"
                            className="timeline-del-btn"
                            onClick={() => onDeleteNote(item.id, entry.id)}
                            title="Notu sil"
                            aria-label="Notu sil"
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>

                      {isEditingEntry ? (
                        <div className="timeline-inline-edit">
                          <input
                            type="text"
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onUpdateNote(item.id, entry.id, editingNoteText);
                                setEditingNoteId(null);
                              }
                              if (e.key === 'Escape') setEditingNoteId(null);
                            }}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="mini-btn-primary"
                            onClick={() => {
                              onUpdateNote(item.id, entry.id, editingNoteText);
                              setEditingNoteId(null);
                            }}
                          >
                            Kaydet
                          </button>
                        </div>
                      ) : (
                        <p
                          className="timeline-entry-text"
                          onClick={() => {
                            setEditingNoteId(entry.id);
                            setEditingNoteText(entry.text);
                          }}
                          title="Düzenlemek için tıkla"
                        >
                          {entry.text}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="timeline-empty-hint">
              Henüz ilerleme notu yok. İlk adımı aşağıdan kaydet.
            </div>
          )}

          <form className="timeline-composer" onSubmit={handleAddNoteSubmit}>
            <input
              type="date"
              className="timeline-date-input"
              value={newNoteDate}
              onChange={(e) => {
                if (e.target.value) setNewNoteDate(e.target.value);
              }}
              title="Not tarihi"
            />
            <input
              ref={newNoteInputRef}
              type="text"
              className="timeline-text-input"
              value={newNoteText}
              onChange={(e) => setNewNoteText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setTimelineOpen(false);
              }}
              placeholder="İlerleme notu ekle..."
            />
            <button
              type="submit"
              className="timeline-send-btn"
              disabled={!newNoteText.trim()}
              title="Notu ekle"
              aria-label="Not ekle"
            >
              <SendHorizontal size={12} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
