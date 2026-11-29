import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { CategoryBar } from './components/CategoryBar';
import { CompactDashboard } from './components/CompactDashboard';
import { DateHeader } from './components/DateHeader';
import { FooterBar } from './components/FooterBar';
import { LoginScreen } from './components/LoginScreen';
import { MiniCalendar } from './components/MiniCalendar';
import { QuickAdd } from './components/QuickAdd';
import { SearchOverlay } from './components/SearchOverlay';
import { SyncModal } from './components/SyncModal';
import { TaskItem } from './components/TaskItem';
import { TitleBar } from './components/TitleBar';
import { useAgenda } from './hooks/useAgenda';
import { useTheme } from './hooks/useTheme';
import { addDays, formatShortDayMonth } from './utils/date';

export function App() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const agenda = useAgenda();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [completedCollapsed, setCompletedCollapsed] = useState(false);
  const [isCompact, setIsCompact] = useState(false);

  const quickAddInputRef = useRef<HTMLInputElement>(null);
  const isDesktop = Boolean(window.ajandaAPI?.isDesktop);

  // Sync initial compact state from Electron window state
  useEffect(() => {
    if (!isDesktop) return;
    window.ajandaAPI
      ?.getCompactMode()
      .then((val) => setIsCompact(Boolean(val)))
      .catch(() => {});
  }, [isDesktop]);

  const setCompact = useCallback(
    async (next: boolean) => {
      if (next) {
        setCalendarOpen(false);
        setSearchOpen(false);
        setSyncOpen(false);
      }
      setIsCompact(next);
      if (window.ajandaAPI?.setCompactMode) {
        await window.ajandaAPI.setCompactMode(next);
      }
    },
    []
  );

  const toggleCompact = useCallback(() => {
    setCompact(!isCompact);
  }, [isCompact, setCompact]);

  const handleExpandAndAdd = useCallback(async () => {
    await setCompact(false);
    agenda.setViewDate(agenda.todayKey);
    window.setTimeout(() => {
      quickAddInputRef.current?.focus();
    }, 260);
  }, [setCompact, agenda]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isCompact) setCompact(false);
        setSearchOpen((v) => !v);
        setCalendarOpen(false);
        return;
      }

      if (isTyping || searchOpen || syncOpen) return;

      if (e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleCompact();
        return;
      }

      if (isCompact) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        agenda.setViewDate(addDays(agenda.viewDate, -1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        agenda.setViewDate(addDays(agenda.viewDate, 1));
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        agenda.setViewDate(agenda.todayKey);
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setCalendarOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'n' || e.key === '/') {
        e.preventDefault();
        quickAddInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [agenda, searchOpen, syncOpen, isCompact, toggleCompact, setCompact]);

  const { overdue, pending, completed } = agenda.viewLists;
  const isEmpty = overdue.length === 0 && pending.length === 0 && completed.length === 0;

  if (agenda.isHostedServer && agenda.syncStatus === 'auth_required') {
    return (
      <div className="app-viewport is-web">
        <div className="app-shell">
          <LoginScreen onLogin={agenda.connectServer} />
        </div>
      </div>
    );
  }

  return (
    <div className={`app-viewport ${isDesktop ? 'is-desktop' : 'is-web'}`}>
      <div className={`app-shell ${isCompact ? 'is-compact' : 'is-expanded'}`}>
        <TitleBar
          todayKey={agenda.todayKey}
          resolvedTheme={resolvedTheme}
          onToggleTheme={toggleTheme}
          calendarOpen={calendarOpen}
          onToggleCalendar={() => setCalendarOpen((v) => !v)}
          onOpenSearch={() => {
            setSearchOpen(true);
            setCalendarOpen(false);
            setSyncOpen(false);
          }}
          onOpenSync={() => {
            setSyncOpen(true);
            setCalendarOpen(false);
            setSearchOpen(false);
          }}
          syncStatus={agenda.syncStatus}
          hasSyncConfig={Boolean(agenda.syncConfig)}
          totalOverdueCount={agenda.totalOverdueCount}
          isCompact={isCompact}
          onToggleCompact={toggleCompact}
        />

        <div className={`compact-dash-slot ${isCompact ? 'is-visible' : ''}`} aria-hidden={!isCompact}>
          <CompactDashboard
            todayKey={agenda.todayKey}
            overdue={agenda.todayLists.overdue}
            pending={agenda.todayLists.pending}
            completed={agenda.todayLists.completed}
            categoryMap={agenda.categoryMap}
            onToggleCompleteToday={agenda.toggleCompleteToday}
            onExpand={() => setCompact(false)}
            onExpandAndAdd={handleExpandAndAdd}
          />
        </div>

        <div className={`full-agenda-body ${isCompact ? 'is-hidden' : ''}`} aria-hidden={isCompact}>
            <div className="header-anchor">
              <DateHeader
                viewDate={agenda.viewDate}
                todayKey={agenda.todayKey}
                dayRelation={agenda.dayRelation}
                onSelectDate={agenda.setViewDate}
                getDaySummary={agenda.getDaySummary}
                onToggleCalendar={() => setCalendarOpen((v) => !v)}
              />

              {calendarOpen && (
                <MiniCalendar
                  viewDate={agenda.viewDate}
                  todayKey={agenda.todayKey}
                  getDaySummary={agenda.getDaySummary}
                  onSelectDate={agenda.setViewDate}
                  onClose={() => setCalendarOpen(false)}
                />
              )}
            </div>

            <div className="quick-add-container">
              <QuickAdd
                viewDate={agenda.viewDate}
                todayKey={agenda.todayKey}
                dayRelation={agenda.dayRelation}
                categories={agenda.categories}
                defaultCategoryId={agenda.activeCategoryId}
                inputRef={quickAddInputRef}
                onAdd={agenda.addItem}
                onAddCategory={agenda.addCategory}
              />

              <CategoryBar
                categories={agenda.categories}
                activeCategoryId={agenda.activeCategoryId}
                dayCategoryCounts={agenda.dayCategoryCounts}
                onSelectCategory={agenda.setActiveCategoryId}
                onAddCategory={agenda.addCategory}
                onDeleteCategory={agenda.deleteCategory}
              />
            </div>

            <main className="agenda-scroll">
              {agenda.showSampleBanner && (
                <div className="sample-banner">
                  <span className="sample-banner-text">
                    <Sparkles size={12} />
                    <span>Örnek maddelerle önizleme</span>
                  </span>
                  <div className="sample-banner-actions">
                    <button
                      type="button"
                      className="sample-clear-btn"
                      onClick={agenda.clearSampleItems}
                    >
                      Temizle
                    </button>
                    <button
                      type="button"
                      className="icon-btn-xs"
                      onClick={agenda.dismissSampleBanner}
                      aria-label="Kapat"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
              )}

              {!agenda.hydrated ? (
                <div className="empty-state">
                  <p className="empty-sub">Yükleniyor...</p>
                </div>
              ) : isEmpty ? (
                <div className="empty-state">
                  <div className="empty-icon-wrap">
                    <CheckCircle2 size={24} strokeWidth={1.6} />
                  </div>
                  <p className="empty-title">
                    {agenda.activeCategoryId
                      ? 'Bu kategoride madde yok'
                      : agenda.dayRelation === 'today'
                        ? 'Bugün tamamen temiz'
                        : agenda.dayRelation === 'future'
                          ? `${formatShortDayMonth(agenda.viewDate)} için plan yok`
                          : `${formatShortDayMonth(agenda.viewDate)} tarihinde kayıt yok`}
                  </p>
                  <p className="empty-sub">
                    {agenda.activeCategoryId
                      ? 'Filtreyi temizleyebilir veya bu kategoriye yeni bir madde ekleyebilirsin.'
                      : agenda.dayRelation === 'past'
                        ? 'Bu günde yapılan bir işi yukarıdan kaydedebilirsin.'
                        : 'Yukarıdaki alandan yeni bir madde ekleyebilirsin.'}
                  </p>
                </div>
              ) : (
                <div className="task-sections">
                  {/* 1. Overdue carried-over tasks (shown on Today AND all intermediate past days!) */}
                  {overdue.length > 0 && (
                    <section className="task-section">
                      <div className="section-header is-overdue">
                        <span className="section-title-group">
                          <Clock size={12} strokeWidth={2.3} />
                          <span>
                            {agenda.dayRelation === 'future'
                              ? 'Önceki Günlerden Ertelenenler'
                              : 'Önceki Günlerden Devredenler'}
                          </span>
                        </span>
                        <span className="section-count is-overdue">{overdue.length}</span>
                      </div>
                      <div className="task-list">
                        {overdue.map((item) => (
                          <TaskItem
                            key={item.id}
                            item={item}
                            todayKey={agenda.todayKey}
                            viewDate={agenda.viewDate}
                            variant="overdue"
                            categories={agenda.categories}
                            categoryMap={agenda.categoryMap}
                            onToggleComplete={agenda.toggleComplete}
                            onUpdate={agenda.updateItem}
                            onAddNote={agenda.addNoteEntry}
                            onUpdateNote={agenda.updateNoteEntry}
                            onDeleteNote={agenda.deleteNoteEntry}
                            onReschedule={agenda.rescheduleItem}
                            onPostponeNextDay={agenda.postponeToNextDay}
                            onDelete={agenda.deleteItem}
                            onNavigateDate={agenda.setViewDate}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 2. Scheduled pending tasks for this date */}
                  {pending.length > 0 && (
                    <section className="task-section">
                      <div className="section-header">
                        <span className="section-title-group">
                          <span>
                            {agenda.dayRelation === 'today'
                              ? 'Bugün Yapılacaklar'
                              : agenda.dayRelation === 'future'
                                ? 'Planlananlar'
                                : 'O Günün Planlananları'}
                          </span>
                        </span>
                        <span className="section-count">{pending.length}</span>
                      </div>
                      <div className="task-list">
                        {pending.map((item) => (
                          <TaskItem
                            key={item.id}
                            item={item}
                            todayKey={agenda.todayKey}
                            viewDate={agenda.viewDate}
                            variant="pending"
                            categories={agenda.categories}
                            categoryMap={agenda.categoryMap}
                            onToggleComplete={agenda.toggleComplete}
                            onUpdate={agenda.updateItem}
                            onAddNote={agenda.addNoteEntry}
                            onUpdateNote={agenda.updateNoteEntry}
                            onDeleteNote={agenda.deleteNoteEntry}
                            onReschedule={agenda.rescheduleItem}
                            onPostponeNextDay={agenda.postponeToNextDay}
                            onDelete={agenda.deleteItem}
                            onNavigateDate={agenda.setViewDate}
                          />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 3. Completed tasks on this date */}
                  {completed.length > 0 && (
                    <section className="task-section">
                      <button
                        type="button"
                        className="section-header section-header-toggle"
                        onClick={() => setCompletedCollapsed((v) => !v)}
                      >
                        <span className="section-title-group">
                          {completedCollapsed ? (
                            <ChevronRight size={13} strokeWidth={2.2} />
                          ) : (
                            <ChevronDown size={13} strokeWidth={2.2} />
                          )}
                          <span>Tamamlananlar</span>
                        </span>
                        <span className="section-count is-done">{completed.length}</span>
                      </button>

                      {!completedCollapsed && (
                        <div className="task-list">
                          {completed.map((item) => (
                            <TaskItem
                              key={item.id}
                              item={item}
                              todayKey={agenda.todayKey}
                              viewDate={agenda.viewDate}
                              variant="completed"
                              categories={agenda.categories}
                              categoryMap={agenda.categoryMap}
                              onToggleComplete={agenda.toggleComplete}
                              onUpdate={agenda.updateItem}
                              onAddNote={agenda.addNoteEntry}
                              onUpdateNote={agenda.updateNoteEntry}
                              onDeleteNote={agenda.deleteNoteEntry}
                              onReschedule={agenda.rescheduleItem}
                              onPostponeNextDay={agenda.postponeToNextDay}
                              onDelete={agenda.deleteItem}
                              onNavigateDate={agenda.setViewDate}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </div>
              )}
            </main>

            <FooterBar
              pendingCount={pending.length}
              overdueCount={overdue.length}
              completedCount={completed.length}
              allItems={agenda.items}
              categories={agenda.categories}
              onImportData={agenda.importData}
            />
          </div>

        {agenda.toast && !isCompact && (
          <div className="toast-pill" role="status">
            <span>{agenda.toast.text}</span>
            {agenda.toast.undoAction && (
              <button
                type="button"
                className="toast-undo-btn"
                onClick={() => {
                  agenda.toast?.undoAction?.();
                  agenda.dismissToast();
                }}
              >
                <Undo2 size={12} />
                <span>Geri Al</span>
              </button>
            )}
          </div>
        )}

        {searchOpen && !isCompact && (
          <SearchOverlay
            items={agenda.items}
            categoryMap={agenda.categoryMap}
            todayKey={agenda.todayKey}
            onSelectDate={agenda.setViewDate}
            onClose={() => setSearchOpen(false)}
          />
        )}

        {syncOpen && !isCompact && (
          <SyncModal
            isHostedServer={agenda.isHostedServer}
            syncConfig={agenda.syncConfig}
            syncStatus={agenda.syncStatus}
            lastSyncedAt={agenda.lastSyncedAt}
            onConnect={agenda.connectServer}
            onDisconnect={agenda.disconnectServer}
            onSyncNow={() => agenda.syncNow()}
            onClose={() => setSyncOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
