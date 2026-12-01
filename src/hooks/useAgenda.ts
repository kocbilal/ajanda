import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AgendaItem,
  Category,
  DaySummary,
  PersistedAgendaData,
  SyncConfig,
  SyncStatus,
  TaskNoteEntry,
} from '../types/agenda';
import { addDays, diffDays, formatShortDayMonth, getTodayKey } from '../utils/date';
import {
  CURRENT_DATA_VERSION,
  DEFAULT_CATEGORIES,
  loadAgendaData,
  saveAgendaData,
} from '../utils/storage';
import {
  ensureCategoryFallback,
  fetchServerMeta,
  filterOutSampleItems,
  getHostedBaseUrl,
  loadSyncConfig,
  loginToServer,
  mergeAgendaLists,
  mergeTombstones,
  normalizeServerUrl,
  pingServer,
  pullFromServer,
  pushAndMergeWithServer,
  saveSyncConfig,
} from '../utils/sync';

export interface ToastMessage {
  id: number;
  text: string;
  undoAction?: () => void;
}

export interface AddItemParams {
  title: string;
  note?: string;
  categoryId?: string | null;
  scheduledDate: string;
  deadlineDate?: string | null;
  asCompleted?: boolean;
  flagged?: boolean;
}

function generateId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const sortOpen = (a: AgendaItem, b: AgendaItem) => {
  if (Boolean(a.flagged) !== Boolean(b.flagged)) return a.flagged ? -1 : 1;
  if (a.scheduledDate !== b.scheduledDate) return a.scheduledDate.localeCompare(b.scheduledDate);
  return a.order - b.order;
};

const sortOverdue = (a: AgendaItem, b: AgendaItem) => {
  if (a.scheduledDate !== b.scheduledDate) return a.scheduledDate.localeCompare(b.scheduledDate);
  if (Boolean(a.flagged) !== Boolean(b.flagged)) return a.flagged ? -1 : 1;
  return a.order - b.order;
};

const sortCompleted = (a: AgendaItem, b: AgendaItem) => {
  const ta = a.completedAt ?? '';
  const tb = b.completedAt ?? '';
  return tb.localeCompare(ta);
};

function isDeferredOnDate(item: AgendaItem, dateKey: string): boolean {
  if (!item.deferredUntil) return false;
  const from = item.deferredFrom ?? item.scheduledDate;
  return dateKey >= from && dateKey < item.deferredUntil;
}

function computeListsForDate(items: AgendaItem[], targetDate: string, todayKey: string) {
  const isFuture = targetDate > todayKey;

  if (isFuture) {
    const overdue = items
      .filter(
        (i) =>
          i.completedDate === null &&
          i.deferredUntil === targetDate &&
          i.scheduledDate < targetDate
      )
      .sort(sortOverdue);

    const pending = items
      .filter(
        (i) =>
          i.completedDate === null &&
          !i.deferredUntil &&
          i.scheduledDate === targetDate
      )
      .sort(sortOpen);

    const completed = items
      .filter(
        (i) =>
          i.completedDate !== null &&
          (i.scheduledDate === targetDate ||
            i.completedDate === targetDate ||
            i.deferredUntil === targetDate)
      )
      .sort(sortCompleted);

    return { overdue, pending, completed };
  }

  const overdue = items
    .filter(
      (i) =>
        !isDeferredOnDate(i, targetDate) &&
        i.scheduledDate < targetDate &&
        (i.completedDate === null || i.completedDate > targetDate)
    )
    .sort(sortOverdue);

  const pending = items
    .filter(
      (i) =>
        !isDeferredOnDate(i, targetDate) &&
        i.scheduledDate === targetDate &&
        (i.completedDate === null || i.completedDate > targetDate)
    )
    .sort(sortOpen);

  const completed = items
    .filter((i) => i.completedDate === targetDate)
    .sort(sortCompleted);

  return { overdue, pending, completed };
}

export function useAgenda() {
  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());
  const [viewDate, setViewDate] = useState<string>(() => getTodayKey());
  const [items, setItems] = useState<AgendaItem[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [deletedIds, setDeletedIds] = useState<Record<string, string>>({});
  const [deletedCategoryIds, setDeletedCategoryIds] = useState<Record<string, string>>({});
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [showSampleBanner, setShowSampleBanner] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Sync state
  const [isHostedServer, setIsHostedServer] = useState(false);
  const [syncConfig, setSyncConfig] = useState<SyncConfig | null>(() => loadSyncConfig());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const syncDebounceRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);
  const dirtyRef = useRef(false);
  const lastRevRef = useRef<number>(-1);

  const viewDateRef = useRef(viewDate);
  const todayKeyRef = useRef(todayKey);
  const itemsRef = useRef(items);
  const categoriesRef = useRef(categories);
  const deletedIdsRef = useRef(deletedIds);
  const deletedCategoryIdsRef = useRef(deletedCategoryIds);
  const syncConfigRef = useRef(syncConfig);
  const showSampleBannerRef = useRef(showSampleBanner);

  viewDateRef.current = viewDate;
  todayKeyRef.current = todayKey;
  itemsRef.current = items;
  categoriesRef.current = categories;
  deletedIdsRef.current = deletedIds;
  deletedCategoryIdsRef.current = deletedCategoryIds;
  syncConfigRef.current = syncConfig;
  showSampleBannerRef.current = showSampleBanner;

  const showToast = useCallback((text: string, undoAction?: () => void) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    const id = Date.now();
    setToast({ id, text, undoAction });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  // Apply merged remote data to local state without triggering dirty push loop
  const applyRemoteData = useCallback((remote: PersistedAgendaData, rev: number) => {
    const mergedDel = mergeTombstones(deletedIdsRef.current, remote.deletedIds ?? {});
    const mergedCatDel = mergeTombstones(
      deletedCategoryIdsRef.current,
      remote.deletedCategoryIds ?? {}
    );
    const remoteItems = Array.isArray(remote.items) ? remote.items : [];
    const localRealItems =
      remoteItems.length > 0 ? filterOutSampleItems(itemsRef.current) : itemsRef.current;

    const mergedItems = mergeAgendaLists(localRealItems, remoteItems, mergedDel);
    const mergedCats = ensureCategoryFallback(
      mergeAgendaLists(categoriesRef.current, remote.categories ?? [], mergedCatDel),
      DEFAULT_CATEGORIES
    );

    lastRevRef.current = rev;
    setDeletedIds(mergedDel);
    setDeletedCategoryIds(mergedCatDel);
    setItems(mergedItems);
    setCategories(mergedCats);
    if (remoteItems.length > 0 || remote.hasDismissedSample) {
      setShowSampleBanner(false);
    }
    setLastSyncedAt(new Date().toISOString());
    setSyncStatus('synced');
  }, []);

  // Full push+merge sync with configured server
  const syncNow = useCallback(
    async (explicitConfig?: SyncConfig, replaceAll = false): Promise<boolean> => {
      const cfg = explicitConfig ?? syncConfigRef.current;
      if (!cfg) return false;
      if (syncInFlightRef.current) return false;

      syncInFlightRef.current = true;
      setSyncStatus('syncing');

      try {
        const localItemsForSync = filterOutSampleItems(itemsRef.current);
        const payload: PersistedAgendaData & { replaceAll?: boolean } = {
          version: CURRENT_DATA_VERSION,
          items: localItemsForSync,
          categories: categoriesRef.current,
          deletedIds: deletedIdsRef.current,
          deletedCategoryIds: deletedCategoryIdsRef.current,
          hasDismissedSample: true,
          replaceAll,
        };

        const res = await pushAndMergeWithServer(cfg, payload);
        if (!res.ok) {
          if (res.authError) {
            setSyncStatus('auth_required');
          } else {
            setSyncStatus('offline');
          }
          return false;
        }

        dirtyRef.current = false;
        applyRemoteData(res.data, res.rev);
        return true;
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [applyRemoteData]
  );

  // Pull only if server revision increased (lightweight background check)
  const checkForRemoteUpdates = useCallback(async () => {
    const cfg = syncConfigRef.current;
    if (!cfg || syncInFlightRef.current) return;

    if (dirtyRef.current) {
      await syncNow(cfg);
      return;
    }

    const meta = await fetchServerMeta(cfg);
    if (!meta.ok) {
      if (meta.authError) setSyncStatus('auth_required');
      else setSyncStatus('offline');
      return;
    }

    if (meta.rev > lastRevRef.current) {
      syncInFlightRef.current = true;
      try {
        const pulled = await pullFromServer(cfg);
        if (pulled.ok) {
          applyRemoteData(pulled.data, pulled.rev);
        } else if (pulled.authError) {
          setSyncStatus('auth_required');
        }
      } finally {
        syncInFlightRef.current = false;
      }
    } else {
      setSyncStatus('synced');
    }
  }, [applyRemoteData, syncNow]);

  const scheduleSyncPush = useCallback(() => {
    dirtyRef.current = true;
    if (!syncConfigRef.current) return;
    if (syncDebounceRef.current) window.clearTimeout(syncDebounceRef.current);
    syncDebounceRef.current = window.setTimeout(() => {
      syncNow();
    }, 450);
  }, [syncNow]);

  // Initial local load
  useEffect(() => {
    let active = true;
    loadAgendaData().then((data) => {
      if (!active) return;
      setItems(data.items);
      setCategories(data.categories);
      setDeletedIds(data.deletedIds);
      setDeletedCategoryIds(data.deletedCategoryIds);
      setShowSampleBanner(
        !data.hasDismissedSample && data.items.some((i) => i.id.startsWith('sample-'))
      );
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // After local hydration: detect self-hosted CyberPanel server OR connect saved Desktop sync
  useEffect(() => {
    if (!hydrated) return;
    let active = true;

    const bootstrapSync = async () => {
      const isDesktop = Boolean(window.ajandaAPI?.isDesktop);

      if (!isDesktop) {
        const hostedUrl = getHostedBaseUrl();
        const ping = await pingServer(hostedUrl);
        if (!active) return;
        if (ping.ok) {
          setIsHostedServer(true);
          const existing = loadSyncConfig();
          if (existing && normalizeServerUrl(existing.serverUrl) === normalizeServerUrl(hostedUrl)) {
            setSyncConfig(existing);
            syncConfigRef.current = existing;
            await syncNow(existing);
          } else {
            setSyncStatus('auth_required');
          }
          return;
        }
      }

      // Desktop (or custom remote web): auto-sync if user connected a server
      const existing = loadSyncConfig();
      if (existing && active) {
        setSyncConfig(existing);
        syncConfigRef.current = existing;
        await syncNow(existing);
      }
    };

    bootstrapSync();
    return () => {
      active = false;
    };
  }, [hydrated, syncNow]);

  // Periodic lightweight sync polling + focus/online wakeups
  useEffect(() => {
    if (!hydrated || !syncConfig || syncStatus === 'auth_required') return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkForRemoteUpdates();
      }
    }, 10_000);

    const onWake = () => {
      if (document.visibilityState === 'visible') {
        checkForRemoteUpdates();
      }
    };
    const onOnline = () => {
      checkForRemoteUpdates();
    };

    window.addEventListener('focus', onWake);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onWake);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [hydrated, syncConfig, syncStatus, checkForRemoteUpdates]);

  // Persist locally on changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveAgendaData({
      version: CURRENT_DATA_VERSION,
      items,
      categories,
      deletedIds,
      deletedCategoryIds,
      hasDismissedSample: !showSampleBanner,
    });
  }, [items, categories, deletedIds, deletedCategoryIds, hydrated, showSampleBanner]);

  // Connect / Login to CyberPanel server
  const connectServer = useCallback(
    async (rawServerUrl: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = normalizeServerUrl(rawServerUrl);
      if (!normalized) {
        return { ok: false, error: 'Sunucu adresini gir (ör. https://ajanda.site.com)' };
      }

      const loginRes = await loginToServer(normalized, password);
      if (!loginRes.ok) {
        return { ok: false, error: loginRes.error };
      }

      const cfg: SyncConfig = { serverUrl: normalized, token: loginRes.token };
      saveSyncConfig(cfg);
      setSyncConfig(cfg);
      syncConfigRef.current = cfg;
      lastRevRef.current = -1;

      const synced = await syncNow(cfg);
      if (synced) {
        showToast('Sunucu senkronizasyonu bağlandı');
      }
      return { ok: true };
    },
    [syncNow, showToast]
  );

  const disconnectServer = useCallback(() => {
    saveSyncConfig(null);
    setSyncConfig(null);
    syncConfigRef.current = null;
    lastRevRef.current = -1;
    setLastSyncedAt(null);
    if (isHostedServer) {
      setSyncStatus('auth_required');
    } else {
      setSyncStatus('idle');
      showToast('Sunucu bağlantısı kapatıldı');
    }
  }, [isHostedServer, showToast]);

  // Automatic midnight rollover watcher
  useEffect(() => {
    const checkDateRollover = () => {
      const freshToday = getTodayKey();
      const prevToday = todayKeyRef.current;
      if (freshToday !== prevToday) {
        setTodayKey(freshToday);
        if (viewDateRef.current === prevToday) {
          setViewDate(freshToday);
        }
        const carriedOverCount = itemsRef.current.filter(
          (i) => i.completedDate === null && i.scheduledDate < freshToday
        ).length;
        if (carriedOverCount > 0) {
          showToast(`Yeni gün başladı · ${carriedOverCount} tamamlanmamış iş aktarıldı`);
        } else {
          showToast('Yeni gün başladı');
        }
      }
    };

    const interval = window.setInterval(checkDateRollover, 15_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkDateRollover();
    };
    window.addEventListener('focus', checkDateRollover);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', checkDateRollover);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [showToast]);

  const dayRelation: 'past' | 'today' | 'future' = useMemo(() => {
    const d = diffDays(viewDate, todayKey);
    if (d < 0) return 'past';
    if (d > 0) return 'future';
    return 'today';
  }, [viewDate, todayKey]);

  const categoryMap = useMemo(() => {
    const m = new Map<string, Category>();
    for (const c of categories) m.set(c.id, c);
    return m;
  }, [categories]);

  const rawViewLists = useMemo(
    () => computeListsForDate(items, viewDate, todayKey),
    [items, viewDate, todayKey]
  );

  const viewLists = useMemo(() => {
    if (!activeCategoryId) return rawViewLists;
    const match = (i: AgendaItem) => i.categoryId === activeCategoryId;
    return {
      overdue: rawViewLists.overdue.filter(match),
      pending: rawViewLists.pending.filter(match),
      completed: rawViewLists.completed.filter(match),
    };
  }, [rawViewLists, activeCategoryId]);

  const todayLists = useMemo(
    () => computeListsForDate(items, todayKey, todayKey),
    [items, todayKey]
  );

  const dayCategoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const allTodayVisible = [
      ...rawViewLists.overdue,
      ...rawViewLists.pending,
      ...rawViewLists.completed,
    ];
    for (const item of allTodayVisible) {
      if (item.categoryId) {
        counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1);
      }
    }
    return counts;
  }, [rawViewLists]);

  const getDaySummary = useCallback(
    (dateKey: string): DaySummary => {
      let overdueCount = 0;
      let ownPending = 0;
      let completedCount = 0;
      const isFuture = dateKey > todayKey;

      for (const item of items) {
        if (item.completedDate === dateKey) {
          completedCount += 1;
        }
        if (isFuture) {
          if (item.completedDate === null) {
            if (item.deferredUntil === dateKey && item.scheduledDate < dateKey) {
              overdueCount += 1;
            } else if (!item.deferredUntil && item.scheduledDate === dateKey) {
              ownPending += 1;
            }
          }
        } else {
          if (
            !isDeferredOnDate(item, dateKey) &&
            (item.completedDate === null || item.completedDate > dateKey)
          ) {
            if (item.scheduledDate < dateKey) {
              overdueCount += 1;
            } else if (item.scheduledDate === dateKey) {
              ownPending += 1;
            }
          }
        }
      }

      return {
        pendingCount: ownPending + overdueCount,
        overdueCount,
        completedCount,
      };
    },
    [items, todayKey]
  );

  const totalOverdueCount = todayLists.overdue.length;

  // Task CRUD (every mutation stamps updatedAt and schedules sync)
  const addItem = useCallback(
    ({
      title,
      note,
      categoryId = null,
      scheduledDate,
      deadlineDate = null,
      asCompleted = false,
      flagged = false,
    }: AddItemParams) => {
      const cleanTitle = title.trim();
      if (!cleanTitle) return;

      const nowIso = new Date().toISOString();
      const maxOrder = itemsRef.current.reduce((m, i) => Math.max(m, i.order), 0);
      const initialNotes: TaskNoteEntry[] =
        note && note.trim()
          ? [
              {
                id: generateId('note'),
                text: note.trim(),
                date: todayKeyRef.current,
                createdAt: nowIso,
              },
            ]
          : [];

      const newItem: AgendaItem = {
        id: generateId('item'),
        title: cleanTitle,
        notes: initialNotes,
        categoryId: categoryId ?? null,
        scheduledDate,
        deadlineDate: deadlineDate || null,
        createdDate: todayKeyRef.current,
        completedDate: asCompleted ? scheduledDate : null,
        completedAt: asCompleted ? nowIso : null,
        createdAt: nowIso,
        updatedAt: nowIso,
        flagged,
        order: maxOrder + 1,
      };

      setItems((prev) => [...prev, newItem]);
      scheduleSyncPush();

      if (scheduledDate !== viewDateRef.current) {
        showToast(
          `Madde ${scheduledDate === todayKeyRef.current ? 'bugüne' : 'ileri tarihe'} eklendi`
        );
      }
    },
    [showToast, scheduleSyncPush]
  );

  const toggleComplete = useCallback(
    (id: string) => {
      const activeView = viewDateRef.current;
      const activeToday = todayKeyRef.current;
      const nowIso = new Date().toISOString();

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          if (item.completedDate) {
            return { ...item, completedDate: null, completedAt: null, updatedAt: nowIso };
          }
          const targetCompletionDate = activeView > activeToday ? activeToday : activeView;
          return {
            ...item,
            deferredFrom: null,
            deferredUntil: null,
            completedDate: targetCompletionDate,
            completedAt: nowIso,
            updatedAt: nowIso,
          };
        })
      );
      scheduleSyncPush();
    },
    [scheduleSyncPush]
  );

  const toggleCompleteToday = useCallback(
    (id: string) => {
      const activeToday = todayKeyRef.current;
      const nowIso = new Date().toISOString();

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          if (item.completedDate) {
            return { ...item, completedDate: null, completedAt: null, updatedAt: nowIso };
          }
          return {
            ...item,
            deferredFrom: null,
            deferredUntil: null,
            completedDate: activeToday,
            completedAt: nowIso,
            updatedAt: nowIso,
          };
        })
      );
      scheduleSyncPush();
    },
    [scheduleSyncPush]
  );

  const updateItem = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<AgendaItem, 'title' | 'flagged' | 'scheduledDate' | 'deadlineDate' | 'categoryId'>
      >
    ) => {
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const nextTitle = patch.title !== undefined ? patch.title.trim() : item.title;
          if (!nextTitle) return item;
          return {
            ...item,
            ...patch,
            title: nextTitle,
            updatedAt: nowIso,
          };
        })
      );
      scheduleSyncPush();
    },
    [scheduleSyncPush]
  );

  // Dated Progress Timeline Note CRUD
  const addNoteEntry = useCallback(
    (itemId: string, text: string, dateKey?: string) => {
      const clean = text.trim();
      if (!clean) return;
      const nowIso = new Date().toISOString();
      const entry: TaskNoteEntry = {
        id: generateId('note'),
        text: clean,
        date: dateKey || todayKeyRef.current,
        createdAt: nowIso,
      };
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, notes: [...(item.notes ?? []), entry], updatedAt: nowIso }
            : item
        )
      );
      scheduleSyncPush();
    },
    [scheduleSyncPush]
  );

  const updateNoteEntry = useCallback(
    (itemId: string, noteId: string, text: string, dateKey?: string) => {
      const clean = text.trim();
      if (!clean) return;
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            notes: (item.notes ?? []).map((n) =>
              n.id === noteId ? { ...n, text: clean, date: dateKey ?? n.date } : n
            ),
            updatedAt: nowIso,
          };
        })
      );
      scheduleSyncPush();
    },
    [scheduleSyncPush]
  );

  const deleteNoteEntry = useCallback(
    (itemId: string, noteId: string) => {
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            notes: (item.notes ?? []).filter((n) => n.id !== noteId),
            updatedAt: nowIso,
          };
        })
      );
      scheduleSyncPush();
    },
    [scheduleSyncPush]
  );

  // Category CRUD
  const addCategory = useCallback(
    (name: string, color: string): Category | null => {
      const clean = name.trim();
      if (!clean) return null;
      const nowIso = new Date().toISOString();
      const cat: Category = {
        id: generateId('cat'),
        name: clean,
        color,
        updatedAt: nowIso,
      };
      setCategories((prev) => [...prev, cat]);
      scheduleSyncPush();
      return cat;
    },
    [scheduleSyncPush]
  );

  const deleteCategory = useCallback(
    (catId: string) => {
      const nowIso = new Date().toISOString();
      setCategories((prev) => prev.filter((c) => c.id !== catId));
      setDeletedCategoryIds((prev) => ({ ...prev, [catId]: nowIso }));
      setItems((prev) =>
        prev.map((i) =>
          i.categoryId === catId ? { ...i, categoryId: null, updatedAt: nowIso } : i
        )
      );
      setActiveCategoryId((prev) => (prev === catId ? null : prev));
      scheduleSyncPush();
    },
    [scheduleSyncPush]
  );

  const rescheduleItem = useCallback(
    (id: string, newDate: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;

      const prevSnapshot = {
        scheduledDate: target.scheduledDate,
        deferredFrom: target.deferredFrom ?? null,
        deferredUntil: target.deferredUntil ?? null,
      };

      const activeToday = todayKeyRef.current;
      const activeView = viewDateRef.current;
      const nowIso = new Date().toISOString();

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;

          if (item.scheduledDate < activeToday && newDate > activeToday) {
            const baseFrom = activeView <= activeToday ? activeView : activeToday;
            const nextFrom =
              item.deferredFrom && item.deferredFrom < baseFrom
                ? item.deferredFrom
                : baseFrom;
            return {
              ...item,
              deferredFrom: nextFrom,
              deferredUntil: newDate,
              updatedAt: nowIso,
            };
          }

          if (newDate <= activeToday) {
            return {
              ...item,
              scheduledDate: item.scheduledDate > newDate ? newDate : item.scheduledDate,
              deferredFrom: null,
              deferredUntil: null,
              updatedAt: nowIso,
            };
          }

          return {
            ...item,
            scheduledDate: newDate,
            deferredFrom: null,
            deferredUntil: null,
            updatedAt: nowIso,
          };
        })
      );
      scheduleSyncPush();

      const tomorrowKey = addDays(activeToday, 1);
      const label =
        newDate === activeToday
          ? 'Bugüne alındı'
          : newDate === tomorrowKey
            ? `Yarına (${formatShortDayMonth(newDate)}) gönderildi`
            : `${formatShortDayMonth(newDate)} tarihine gönderildi`;

      showToast(label, () => {
        const undoIso = new Date().toISOString();
        setItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, ...prevSnapshot, updatedAt: undoIso } : item
          )
        );
        scheduleSyncPush();
      });
    },
    [showToast, scheduleSyncPush]
  );

  const postponeToNextDay = useCallback(
    (id: string) => {
      const base =
        viewDateRef.current > todayKeyRef.current ? viewDateRef.current : todayKeyRef.current;
      rescheduleItem(id, addDays(base, 1));
    },
    [rescheduleItem]
  );

  const deleteItem = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.filter((i) => i.id !== id));
      setDeletedIds((prev) => ({ ...prev, [id]: nowIso }));
      scheduleSyncPush();

      showToast('Madde silindi', () => {
        const undoIso = new Date().toISOString();
        setDeletedIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setItems((prev) => [...prev, { ...target, updatedAt: undoIso }]);
        scheduleSyncPush();
      });
    },
    [showToast, scheduleSyncPush]
  );

  const clearSampleItems = useCallback(() => {
    setItems((prev) => prev.filter((i) => !i.id.startsWith('sample-')));
    setShowSampleBanner(false);
    showToast('Örnek maddeler temizlendi');
  }, [showToast]);

  const dismissSampleBanner = useCallback(() => {
    setShowSampleBanner(false);
  }, []);

  const importData = useCallback(
    (imported: { items: AgendaItem[]; categories?: Category[] }) => {
      setItems(imported.items);
      if (imported.categories && imported.categories.length > 0) {
        setCategories(imported.categories);
      }
      setDeletedIds({});
      setDeletedCategoryIds({});
      setShowSampleBanner(false);
      if (syncConfigRef.current) {
        syncNow(syncConfigRef.current, true);
      }
      showToast(`${imported.items.length} madde içe aktarıldı`);
    },
    [showToast, syncNow]
  );

  return {
    todayKey,
    viewDate,
    setViewDate,
    dayRelation,
    items,
    categories,
    categoryMap,
    activeCategoryId,
    setActiveCategoryId,
    dayCategoryCounts,
    hydrated,
    viewLists,
    todayLists,
    getDaySummary,
    totalOverdueCount,
    showSampleBanner,
    toast,
    dismissToast,
    // Sync exports
    isHostedServer,
    syncConfig,
    syncStatus,
    lastSyncedAt,
    connectServer,
    disconnectServer,
    syncNow,
    // Mutations
    addItem,
    toggleComplete,
    toggleCompleteToday,
    updateItem,
    addNoteEntry,
    updateNoteEntry,
    deleteNoteEntry,
    addCategory,
    deleteCategory,
    rescheduleItem,
    postponeToNextDay,
    deleteItem,
    clearSampleItems,
    dismissSampleBanner,
    importData,
  };
}
