export interface Category {
  id: string;
  name: string;
  color: string;
  updatedAt?: string;
}

export interface TaskNoteEntry {
  id: string;
  text: string;
  /** Local date YYYY-MM-DD when this update/note was logged. */
  date: string;
  /** Exact ISO timestamp for HH:mm display and ordering. */
  createdAt: string;
}

export interface AgendaItem {
  id: string;
  title: string;
  /** Legacy single-note field (auto-migrated to notes[] on load). */
  note?: string;
  /** Chronological dated progress notes shown as a vertical timeline. */
  notes?: TaskNoteEntry[];
  /** Optional category ID. */
  categoryId?: string | null;
  /** The target/scheduled date (YYYY-MM-DD) when the item belongs on the agenda. */
  scheduledDate: string;
  /** Optional deadline / due date (YYYY-MM-DD). When set, remaining days are shown instead of elapsed delay. */
  deadlineDate?: string | null;
  /** Original creation date (YYYY-MM-DD). */
  createdDate: string;
  /** If an overdue item was postponed/snoozed, the date from which it is hidden (YYYY-MM-DD). */
  deferredFrom?: string | null;
  /** If an overdue item was postponed/snoozed, the future date on which it reappears (YYYY-MM-DD). */
  deferredUntil?: string | null;
  /** The local date (YYYY-MM-DD) on which it was completed, or null if open. */
  completedDate: string | null;
  /** ISO timestamp when completed. */
  completedAt: string | null;
  /** ISO timestamp when created. */
  createdAt: string;
  /** ISO timestamp of last modification (used for multi-device sync merge). */
  updatedAt?: string;
  /** Subtle Apple-style flag / highlight. */
  flagged?: boolean;
  /** Ordering weight. */
  order: number;
}

export interface PersistedAgendaData {
  version: number;
  items: AgendaItem[];
  categories?: Category[];
  deletedIds?: Record<string, string>;
  deletedCategoryIds?: Record<string, string>;
  hasDismissedSample?: boolean;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'auth_required' | 'error';

export interface SyncConfig {
  serverUrl: string;
  token: string;
}

export interface DaySummary {
  /** Number of open/pending items active on this date (including overdue carried over). */
  pendingCount: number;
  /** Number of overdue items carried over into this date. */
  overdueCount: number;
  /** Number of items completed on this date. */
  completedCount: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface DesktopAPI {
  isDesktop: boolean;
  loadData: () => Promise<PersistedAgendaData | null>;
  saveData: (payload: PersistedAgendaData) => Promise<{ ok: boolean; error?: string }>;
  openDataFolder: () => Promise<boolean>;
  minimize: () => Promise<void>;
  toggleMaximize: () => Promise<boolean>;
  close: () => Promise<void>;
  getAlwaysOnTop: () => Promise<boolean>;
  setAlwaysOnTop: (val: boolean) => Promise<boolean>;
  getCompactMode: () => Promise<boolean>;
  setCompactMode: (val: boolean) => Promise<boolean>;
}

declare global {
  interface Window {
    ajandaAPI?: DesktopAPI;
  }
}
