import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, Flag, Hourglass, Plus, StickyNote, Tag, X } from 'lucide-react';
import { AddItemParams } from '../hooks/useAgenda';
import { Category } from '../types/agenda';
import {
  addDays,
  formatShortDayMonth,
  getNextMonday,
} from '../utils/date';
import { CATEGORY_COLOR_PALETTE } from '../utils/storage';

interface QuickAddProps {
  viewDate: string;
  todayKey: string;
  dayRelation: 'past' | 'today' | 'future';
  categories: Category[];
  defaultCategoryId: string | null;
  inputRef: React.RefObject<HTMLInputElement>;
  onAdd: (params: AddItemParams) => void;
  onAddCategory: (name: string, color: string) => Category | null;
}

export const QuickAdd: React.FC<QuickAddProps> = ({
  viewDate,
  todayKey,
  dayRelation,
  categories,
  defaultCategoryId,
  inputRef,
  onAdd,
  onAddCategory,
}) => {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(defaultCategoryId);
  const [asCompleted, setAsCompleted] = useState(dayRelation === 'past');
  const [targetDate, setTargetDate] = useState(viewDate);
  const [deadlineDate, setDeadlineDate] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [deadlineMenuOpen, setDeadlineMenuOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');

  const cardRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setTargetDate(viewDate);
    setAsCompleted(dayRelation === 'past');
  }, [viewDate, dayRelation]);

  useEffect(() => {
    setCategoryId(defaultCategoryId);
  }, [defaultCategoryId]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setDateMenuOpen(false);
        setDeadlineMenuOpen(false);
        setCatMenuOpen(false);
        if (!title.trim() && !note.trim()) {
          setExpanded(false);
          setShowNote(false);
        }
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [title, note]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({
      title,
      note: showNote ? note : undefined,
      categoryId,
      scheduledDate: targetDate,
      deadlineDate,
      asCompleted,
      flagged,
    });
    setTitle('');
    setNote('');
    setFlagged(false);
    setDeadlineDate(null);
    setShowNote(false);
    setDateMenuOpen(false);
    setDeadlineMenuOpen(false);
    setCatMenuOpen(false);
    setTargetDate(viewDate);
    inputRef.current?.focus();
  };

  const handleQuickCreateCategory = () => {
    if (!quickCatName.trim()) return;
    const color =
      CATEGORY_COLOR_PALETTE[categories.length % CATEGORY_COLOR_PALETTE.length];
    const created = onAddCategory(quickCatName, color);
    if (created) {
      setCategoryId(created.id);
      setQuickCatName('');
      setCatMenuOpen(false);
    }
  };

  const tomorrowKey = addDays(todayKey, 1);
  const nextMondayKey = getNextMonday(todayKey);

  const targetDateLabel =
    targetDate === todayKey
      ? 'Bugün'
      : targetDate === tomorrowKey
        ? 'Yarın'
        : formatShortDayMonth(targetDate);

  const isCustomFuture = targetDate !== viewDate;
  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null;

  return (
    <form
      ref={cardRef}
      className={`quick-add ${expanded ? 'is-expanded' : ''}`}
      onSubmit={handleSubmit}
    >
      <div className="quick-add-main">
        <button
          type="button"
          className={`quick-mode-btn ${asCompleted ? 'is-done-mode' : ''}`}
          onClick={() => {
            setAsCompleted((v) => !v);
            setExpanded(true);
            inputRef.current?.focus();
          }}
          title={
            asCompleted
              ? 'Yapıldı olarak eklenecek (değiştirmek için tıkla)'
              : 'Yapılacak olarak eklenecek (yapılan iş kaydı için tıkla)'
          }
          aria-label="Kayıt türü"
        >
          {asCompleted ? (
            <Check size={12} strokeWidth={3} />
          ) : (
            <Plus size={13} strokeWidth={2.5} />
          )}
        </button>

        <input
          ref={inputRef}
          type="text"
          className="quick-add-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onFocus={() => setExpanded(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setTitle('');
              setNote('');
              setShowNote(false);
              setExpanded(false);
              setDateMenuOpen(false);
              setDeadlineMenuOpen(false);
              setCatMenuOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder={
            asCompleted
              ? 'Yapılan işi kaydet...'
              : dayRelation === 'future'
                ? `${formatShortDayMonth(viewDate)} için plan ekle...`
                : 'Yeni madde ekle...'
          }
          autoComplete="off"
        />

        {title.trim() && (
          <button type="submit" className="quick-submit-btn">
            Ekle
          </button>
        )}
      </div>

      {expanded && (
        <div className="quick-add-extra">
          {showNote && (
            <input
              type="text"
              className="quick-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="İlk ilerleme notu (bugünün tarihiyle kaydedilir)..."
              autoComplete="off"
            />
          )}

          <div className="quick-add-toolbar">
            <div className="quick-add-tools-left">
              {/* Date Picker Chip */}
              <div className="date-chip-wrap">
                <button
                  type="button"
                  className={`tool-chip ${isCustomFuture ? 'is-accent' : ''}`}
                  onClick={() => {
                    setDateMenuOpen((v) => !v);
                    setDeadlineMenuOpen(false);
                    setCatMenuOpen(false);
                  }}
                  title="Tarih seç (ileri tarihli görev ekle)"
                >
                  <CalendarDays size={12} strokeWidth={2} />
                  <span>{targetDateLabel}</span>
                </button>

                {dateMenuOpen && (
                  <div className="mini-dropdown">
                    <button
                      type="button"
                      className={`dropdown-item ${targetDate === todayKey ? 'is-active' : ''}`}
                      onClick={() => {
                        setTargetDate(todayKey);
                        setDateMenuOpen(false);
                      }}
                    >
                      <span>Bugün</span>
                      <span className="dropdown-meta">{formatShortDayMonth(todayKey)}</span>
                    </button>
                    <button
                      type="button"
                      className={`dropdown-item ${targetDate === tomorrowKey ? 'is-active' : ''}`}
                      onClick={() => {
                        setTargetDate(tomorrowKey);
                        setDateMenuOpen(false);
                      }}
                    >
                      <span>Yarın</span>
                      <span className="dropdown-meta">{formatShortDayMonth(tomorrowKey)}</span>
                    </button>
                    <button
                      type="button"
                      className={`dropdown-item ${targetDate === nextMondayKey ? 'is-active' : ''}`}
                      onClick={() => {
                        setTargetDate(nextMondayKey);
                        setDateMenuOpen(false);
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
                        value={targetDate}
                        onChange={(e) => {
                          if (e.target.value) {
                            setTargetDate(e.target.value);
                            setDateMenuOpen(false);
                          }
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Deadline Picker Chip */}
              <div className="date-chip-wrap">
                <button
                  type="button"
                  className={`tool-chip ${deadlineDate ? 'is-deadline' : ''}`}
                  onClick={() => {
                    setDeadlineMenuOpen((v) => !v);
                    setDateMenuOpen(false);
                    setCatMenuOpen(false);
                  }}
                  title="Son teslim tarihi (Deadline) belirle"
                >
                  <Hourglass size={11.5} strokeWidth={2.1} />
                  <span>{deadlineDate ? `Son: ${formatShortDayMonth(deadlineDate)}` : 'Deadline'}</span>
                </button>

                {deadlineMenuOpen && (
                  <div className="mini-dropdown">
                    <button
                      type="button"
                      className={`dropdown-item ${deadlineDate === todayKey ? 'is-active' : ''}`}
                      onClick={() => {
                        setDeadlineDate(todayKey);
                        setDeadlineMenuOpen(false);
                      }}
                    >
                      <span>Bugün</span>
                      <span className="dropdown-meta">{formatShortDayMonth(todayKey)}</span>
                    </button>
                    <button
                      type="button"
                      className={`dropdown-item ${deadlineDate === tomorrowKey ? 'is-active' : ''}`}
                      onClick={() => {
                        setDeadlineDate(tomorrowKey);
                        setDeadlineMenuOpen(false);
                      }}
                    >
                      <span>Yarın</span>
                      <span className="dropdown-meta">{formatShortDayMonth(tomorrowKey)}</span>
                    </button>
                    <button
                      type="button"
                      className={`dropdown-item ${deadlineDate === addDays(todayKey, 3) ? 'is-active' : ''}`}
                      onClick={() => {
                        setDeadlineDate(addDays(todayKey, 3));
                        setDeadlineMenuOpen(false);
                      }}
                    >
                      <span>3 gün sonra</span>
                      <span className="dropdown-meta">{formatShortDayMonth(addDays(todayKey, 3))}</span>
                    </button>
                    <button
                      type="button"
                      className={`dropdown-item ${deadlineDate === addDays(todayKey, 7) ? 'is-active' : ''}`}
                      onClick={() => {
                        setDeadlineDate(addDays(todayKey, 7));
                        setDeadlineMenuOpen(false);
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
                        value={deadlineDate ?? todayKey}
                        onChange={(e) => {
                          if (e.target.value) {
                            setDeadlineDate(e.target.value);
                            setDeadlineMenuOpen(false);
                          }
                        }}
                      />
                    </label>
                    {deadlineDate && (
                      <>
                        <div className="dropdown-divider" />
                        <button
                          type="button"
                          className="dropdown-item is-danger-text"
                          onClick={() => {
                            setDeadlineDate(null);
                            setDeadlineMenuOpen(false);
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

              {/* Category Picker Chip */}
              <div className="date-chip-wrap">
                <button
                  type="button"
                  className="tool-chip"
                  onClick={() => {
                    setCatMenuOpen((v) => !v);
                    setDateMenuOpen(false);
                    setDeadlineMenuOpen(false);
                  }}
                  style={
                    selectedCategory
                      ? {
                          background: `${selectedCategory.color}1e`,
                          color: selectedCategory.color,
                          fontWeight: 600,
                        }
                      : undefined
                  }
                  title="Kategori seç"
                >
                  {selectedCategory ? (
                    <span className="cat-dot" style={{ background: selectedCategory.color }} />
                  ) : (
                    <Tag size={11.5} strokeWidth={2} />
                  )}
                  <span>{selectedCategory ? selectedCategory.name : 'Kategori'}</span>
                </button>

                {catMenuOpen && (
                  <div className="mini-dropdown">
                    <button
                      type="button"
                      className={`dropdown-item ${categoryId === null ? 'is-active' : ''}`}
                      onClick={() => {
                        setCategoryId(null);
                        setCatMenuOpen(false);
                      }}
                    >
                      <span>Kategorisiz</span>
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`dropdown-item ${categoryId === cat.id ? 'is-active' : ''}`}
                        onClick={() => {
                          setCategoryId(cat.id);
                          setCatMenuOpen(false);
                        }}
                      >
                        <span className="dropdown-icon-label">
                          <span className="cat-dot" style={{ background: cat.color }} />
                          <span>{cat.name}</span>
                        </span>
                      </button>
                    ))}
                    <div className="dropdown-divider" />
                    <div className="dropdown-inline-create">
                      <input
                        type="text"
                        value={quickCatName}
                        onChange={(e) => setQuickCatName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleQuickCreateCategory();
                          }
                        }}
                        placeholder="+ Yeni kategori..."
                        maxLength={24}
                      />
                      {quickCatName.trim() && (
                        <button
                          type="button"
                          className="mini-btn-primary"
                          onClick={handleQuickCreateCategory}
                        >
                          Ekle
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Note Toggle Chip */}
              <button
                type="button"
                className={`tool-chip ${showNote ? 'is-active' : ''}`}
                onClick={() => setShowNote((v) => !v)}
                title="İlerleme notu ekle"
              >
                <StickyNote size={12} strokeWidth={2} />
                <span>Not</span>
              </button>

              {/* Flag Toggle Chip */}
              <button
                type="button"
                className={`tool-chip ${flagged ? 'is-flagged' : ''}`}
                onClick={() => setFlagged((v) => !v)}
                title="Önemli olarak işaretle"
              >
                <Flag size={12} strokeWidth={2} />
              </button>
            </div>

            <span className="quick-mode-hint">
              {asCompleted ? 'Yapıldı kaydı' : 'Yapılacak'}
            </span>
          </div>
        </div>
      )}
    </form>
  );
};
