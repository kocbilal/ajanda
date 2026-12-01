import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Search, X } from 'lucide-react';
import { AgendaItem, Category } from '../types/agenda';
import { diffDays, formatShortDayMonth, getDeadlineInfo } from '../utils/date';

type FilterTab = 'all' | 'overdue' | 'upcoming' | 'completed';

interface SearchOverlayProps {
  items: AgendaItem[];
  categoryMap: Map<string, Category>;
  todayKey: string;
  onSelectDate: (dateKey: string) => void;
  onClose: () => void;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  items,
  categoryMap,
  todayKey,
  onSelectDate,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<FilterTab>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const counts = useMemo(() => {
    let overdue = 0;
    let upcoming = 0;
    let completed = 0;
    for (const i of items) {
      if (i.completedDate) completed++;
      else if (i.deferredUntil && i.deferredUntil > todayKey) upcoming++;
      else if (i.scheduledDate < todayKey) overdue++;
      else if (i.scheduledDate > todayKey) upcoming++;
    }
    return { all: items.length, overdue, upcoming, completed };
  }, [items, todayKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    return items
      .filter((item) => {
        const isDeferredFuture =
          item.completedDate === null && Boolean(item.deferredUntil && item.deferredUntil > todayKey);
        if (
          tab === 'overdue' &&
          !(item.completedDate === null && !isDeferredFuture && item.scheduledDate < todayKey)
        ) {
          return false;
        }
        if (
          tab === 'upcoming' &&
          !(item.completedDate === null && (isDeferredFuture || item.scheduledDate > todayKey))
        ) {
          return false;
        }
        if (tab === 'completed' && item.completedDate === null) {
          return false;
        }
        if (!q) return true;
        const catName = item.categoryId
          ? categoryMap.get(item.categoryId)?.name.toLocaleLowerCase('tr') ?? ''
          : '';
        const notesMatch = (item.notes ?? []).some((n) =>
          n.text.toLocaleLowerCase('tr').includes(q)
        );
        return (
          item.title.toLocaleLowerCase('tr').includes(q) ||
          catName.includes(q) ||
          notesMatch
        );
      })
      .sort((a, b) => {
        if (tab === 'upcoming') {
          const da = a.deferredUntil && a.deferredUntil > todayKey ? a.deferredUntil : a.scheduledDate;
          const db = b.deferredUntil && b.deferredUntil > todayKey ? b.deferredUntil : b.scheduledDate;
          return da.localeCompare(db);
        }
        if (tab === 'completed') return (b.completedAt ?? '').localeCompare(a.completedAt ?? '');
        if (tab === 'overdue') return a.scheduledDate.localeCompare(b.scheduledDate);
        if (Boolean(a.completedDate) !== Boolean(b.completedDate)) {
          return a.completedDate ? 1 : -1;
        }
        return b.scheduledDate.localeCompare(a.scheduledDate);
      })
      .slice(0, 60);
  }, [items, categoryMap, query, tab, todayKey]);

  const jumpToItem = (item: AgendaItem) => {
    if (item.completedDate) {
      onSelectDate(item.completedDate);
    } else if (item.deferredUntil && item.deferredUntil > todayKey) {
      onSelectDate(item.deferredUntil);
    } else if (item.scheduledDate < todayKey) {
      onSelectDate(todayKey);
    } else {
      onSelectDate(item.scheduledDate);
    }
    onClose();
  };

  return (
    <div className="overlay-backdrop" onMouseDown={onClose}>
      <div
        className="search-modal"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Ajandada ara"
      >
        <div className="search-input-row">
          <Search size={15} className="search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tüm günlerde, notlarda veya kategorilerde ara..."
          />
          {query && (
            <button
              type="button"
              className="icon-btn-xs"
              onClick={() => setQuery('')}
              aria-label="Temizle"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="search-tabs">
          <button
            type="button"
            className={`search-tab ${tab === 'all' ? 'is-active' : ''}`}
            onClick={() => setTab('all')}
          >
            Tümü <span>{counts.all}</span>
          </button>
          <button
            type="button"
            className={`search-tab ${tab === 'overdue' ? 'is-active' : ''}`}
            onClick={() => setTab('overdue')}
          >
            Geciken <span>{counts.overdue}</span>
          </button>
          <button
            type="button"
            className={`search-tab ${tab === 'upcoming' ? 'is-active' : ''}`}
            onClick={() => setTab('upcoming')}
          >
            İleri Tarih <span>{counts.upcoming}</span>
          </button>
          <button
            type="button"
            className={`search-tab ${tab === 'completed' ? 'is-active' : ''}`}
            onClick={() => setTab('completed')}
          >
            Yapılan <span>{counts.completed}</span>
          </button>
        </div>

        <div className="search-results">
          {filtered.length === 0 ? (
            <div className="search-empty">Eşleşen madde bulunamadı</div>
          ) : (
            filtered.map((item) => {
              const isDeferredFuture =
                item.completedDate === null && Boolean(item.deferredUntil && item.deferredUntil > todayKey);
              const isOverdue =
                item.completedDate === null && !isDeferredFuture && item.scheduledDate < todayKey;
              const deadlineInfo =
                item.completedDate === null && item.deadlineDate
                  ? getDeadlineInfo(item.deadlineDate, todayKey)
                  : null;
              const delay = isOverdue ? diffDays(todayKey, item.scheduledDate) : 0;
              const cat = item.categoryId ? categoryMap.get(item.categoryId) : undefined;
              const lastNote =
                item.notes && item.notes.length > 0
                  ? item.notes[item.notes.length - 1]
                  : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  className="search-result-row"
                  onClick={() => jumpToItem(item)}
                >
                  <span className="search-result-icon">
                    {item.completedDate ? (
                      <CheckCircle2 size={14} className="c-done" />
                    ) : isOverdue ? (
                      <Clock size={14} className="c-overdue" />
                    ) : (
                      <Calendar size={14} className="c-pending" />
                    )}
                  </span>

                  <span className="search-result-text">
                    <span className={`search-result-title ${item.completedDate ? 'is-done' : ''}`}>
                      {cat && (
                        <span
                          className="cat-dot-inline"
                          style={{ background: cat.color }}
                          title={cat.name}
                        />
                      )}
                      {item.title}
                    </span>
                    {lastNote && (
                      <span className="search-result-note">
                        {formatShortDayMonth(lastNote.date)}: {lastNote.text}
                      </span>
                    )}
                  </span>

                  <span className="search-result-meta">
                    {deadlineInfo ? (
                      <span className={`deadline-mini is-${deadlineInfo.urgency}`}>
                        {deadlineInfo.shortLabel}
                      </span>
                    ) : isOverdue ? (
                      <span className={`delay-mini ${delay >= 3 ? 'is-severe' : ''}`}>
                        {delay}g gecikti
                      </span>
                    ) : isDeferredFuture && item.deferredUntil ? (
                      <span>→ {formatShortDayMonth(item.deferredUntil)}</span>
                    ) : item.completedDate ? (
                      <span>{formatShortDayMonth(item.completedDate)}</span>
                    ) : item.scheduledDate === todayKey ? (
                      <span>Bugün</span>
                    ) : (
                      <span>{formatShortDayMonth(item.scheduledDate)}</span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
