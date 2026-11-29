import React, { useEffect, useState } from 'react';
import {
  Calendar,
  ChevronUp,
  Cloud,
  CloudOff,
  Minus,
  Moon,
  Pin,
  PinOff,
  RefreshCw,
  Search,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { SyncStatus } from '../types/agenda';
import { formatShortDayMonth, getWeekdayShort } from '../utils/date';

interface TitleBarProps {
  todayKey: string;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  calendarOpen: boolean;
  onToggleCalendar: () => void;
  onOpenSearch: () => void;
  onOpenSync: () => void;
  syncStatus: SyncStatus;
  hasSyncConfig: boolean;
  totalOverdueCount: number;
  isCompact: boolean;
  onToggleCompact: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  todayKey,
  resolvedTheme,
  onToggleTheme,
  calendarOpen,
  onToggleCalendar,
  onOpenSearch,
  onOpenSync,
  syncStatus,
  hasSyncConfig,
  totalOverdueCount,
  isCompact,
  onToggleCompact,
}) => {
  const isDesktop = Boolean(window.ajandaAPI?.isDesktop);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (!isDesktop) return;
    window.ajandaAPI?.getAlwaysOnTop().then(setPinned).catch(() => {});
  }, [isDesktop]);

  const handleTogglePin = async () => {
    if (!window.ajandaAPI) return;
    const next = await window.ajandaAPI.setAlwaysOnTop(!pinned);
    setPinned(next);
  };

  return (
    <header className="titlebar">
      <div className="titlebar-brand">
        <span className="brand-dot" aria-hidden="true" />
        <span className="brand-name">Ajanda</span>
        {isCompact ? (
          <span className="titlebar-date-chip">
            {formatShortDayMonth(todayKey)} · {getWeekdayShort(todayKey)}
          </span>
        ) : (
          totalOverdueCount > 0 && (
            <span
              className="titlebar-overdue-pill"
              title={`${totalOverdueCount} geciken iş var`}
            >
              {totalOverdueCount} geciken
            </span>
          )
        )}
      </div>

      <div className="titlebar-actions">
        {!isCompact && (
          <>
            <button
              type="button"
              className={`icon-btn sync-icon-btn ${
                hasSyncConfig && syncStatus === 'synced'
                  ? 'is-synced'
                  : syncStatus === 'offline' || syncStatus === 'auth_required'
                    ? 'is-offline'
                    : ''
              }`}
              onClick={onOpenSync}
              title={
                syncStatus === 'syncing'
                  ? 'Sunucu ile eşitleniyor...'
                  : hasSyncConfig && syncStatus === 'synced'
                    ? 'Sunucu senkronize (ayarlar için tıkla)'
                    : syncStatus === 'offline'
                      ? 'Sunucuya ulaşılamıyor (çevrimdışı)'
                      : 'Sunucu senkronizasyonunu bağla'
              }
              aria-label="Sunucu senkronizasyonu"
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw size={14} strokeWidth={2} className="spin-icon" />
              ) : syncStatus === 'offline' ? (
                <CloudOff size={14} strokeWidth={2} />
              ) : (
                <Cloud size={15} strokeWidth={2} />
              )}
              {hasSyncConfig && syncStatus === 'synced' && (
                <span className="sync-live-dot" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onOpenSearch}
              title="Ara ve Yaklaşanlar (Ctrl+K)"
              aria-label="Ara"
            >
              <Search size={15} strokeWidth={2} />
            </button>

            <button
              type="button"
              className={`icon-btn ${calendarOpen ? 'is-active' : ''}`}
              data-calendar-trigger="true"
              onClick={onToggleCalendar}
              title="Aylık Takvim (C)"
              aria-label="Takvim"
            >
              <Calendar size={15} strokeWidth={2} />
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              title={resolvedTheme === 'dark' ? 'Açık Tema' : 'Koyu Tema'}
              aria-label="Tema değiştir"
            >
              {resolvedTheme === 'dark' ? (
                <Sun size={15} strokeWidth={2} />
              ) : (
                <Moon size={15} strokeWidth={2} />
              )}
            </button>
          </>
        )}

        <button
          type="button"
          className={`icon-btn compact-toggle-btn ${isCompact ? 'is-active is-collapsed' : ''}`}
          onClick={onToggleCompact}
          title={isCompact ? 'Tam ajandaya genişlet (D)' : 'Kompakt dashboard moduna küçült (D)'}
          aria-label={isCompact ? 'Genişlet' : 'Dashboard moduna küçült'}
        >
          <ChevronUp size={15} strokeWidth={2.3} className="compact-chevron-icon" />
        </button>

        {isDesktop && (
          <>
            <button
              type="button"
              className={`icon-btn ${pinned ? 'is-pinned' : ''}`}
              onClick={handleTogglePin}
              title={pinned ? 'Üstte sabitlemeyi kaldır' : 'Her zaman üstte tut'}
              aria-label="Üstte tut"
            >
              {pinned ? (
                <Pin size={14} strokeWidth={2.2} />
              ) : (
                <PinOff size={14} strokeWidth={2} />
              )}
            </button>

            <span className="titlebar-divider" aria-hidden="true" />

            <div className="window-controls">
              <button
                type="button"
                className="win-btn"
                onClick={() => window.ajandaAPI?.minimize()}
                title="Küçült"
                aria-label="Küçült"
              >
                <Minus size={14} strokeWidth={2} />
              </button>
              {!isCompact && (
                <button
                  type="button"
                  className="win-btn"
                  onClick={() => window.ajandaAPI?.toggleMaximize()}
                  title="Büyüt / Geri Yükle"
                  aria-label="Büyüt"
                >
                  <Square size={11} strokeWidth={2} />
                </button>
              )}
              <button
                type="button"
                className="win-btn win-btn-close"
                onClick={() => window.ajandaAPI?.close()}
                title="Kapat"
                aria-label="Kapat"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
