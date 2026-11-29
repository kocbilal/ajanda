import React, { useEffect, useRef, useState } from 'react';
import { Download, FolderOpen, Keyboard, MoreHorizontal, Upload } from 'lucide-react';
import { AgendaItem, Category } from '../types/agenda';
import { exportAgendaToJsonFile, parseImportedJson } from '../utils/storage';

interface FooterBarProps {
  pendingCount: number;
  overdueCount: number;
  completedCount: number;
  allItems: AgendaItem[];
  categories: Category[];
  onImportData: (data: { items: AgendaItem[]; categories?: Category[] }) => void;
}

export const FooterBar: React.FC<FooterBarProps> = ({
  pendingCount,
  overdueCount,
  completedCount,
  allItems,
  categories,
  onImportData,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen && !shortcutsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setShortcutsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen, shortcutsOpen]);

  const totalOpen = pendingCount + overdueCount;
  const totalDay = totalOpen + completedCount;
  const ratio = totalDay > 0 ? completedCount / totalDay : 0;

  const r = 5.5;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - ratio);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedJson(String(reader.result ?? ''));
      if (parsed) {
        onImportData(parsed);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const parts: string[] = [];
  if (overdueCount > 0) parts.push(`${overdueCount} geciken`);
  if (pendingCount > 0) parts.push(`${pendingCount} yapılacak`);
  if (completedCount > 0) parts.push(`${completedCount} tamamlandı`);

  return (
    <footer className="footer-bar">
      <div className="footer-summary">
        <svg className="progress-ring" width="15" height="15" viewBox="0 0 15 15" aria-hidden="true">
          <circle className="progress-ring-track" cx="7.5" cy="7.5" r={r} />
          <circle
            className="progress-ring-fill"
            cx="7.5"
            cy="7.5"
            r={r}
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        </svg>
        <span>{parts.length > 0 ? parts.join(' · ') : 'Gün sakin'}</span>
      </div>

      <div className="footer-right" ref={menuRef}>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        <button
          type="button"
          className="footer-icon-btn"
          onClick={() => {
            setShortcutsOpen((v) => !v);
            setMenuOpen(false);
          }}
          title="Klavye kısayolları"
          aria-label="Klavye kısayolları"
        >
          <Keyboard size={13} />
        </button>

        <button
          type="button"
          className="footer-icon-btn"
          onClick={() => {
            setMenuOpen((v) => !v);
            setShortcutsOpen(false);
          }}
          title="Yedekleme ve seçenekler"
          aria-label="Seçenekler"
        >
          <MoreHorizontal size={14} />
        </button>

        {shortcutsOpen && (
          <div className="footer-popover shortcuts-popover">
            <div className="popover-title">Klavye Kısayolları</div>
            <div className="shortcut-row">
              <span>Yeni madde</span>
              <kbd>N</kbd>
            </div>
            <div className="shortcut-row">
              <span>Önceki / Sonraki gün</span>
              <span>
                <kbd>←</kbd> <kbd>→</kbd>
              </span>
            </div>
            <div className="shortcut-row">
              <span>Bugüne dön</span>
              <kbd>T</kbd>
            </div>
            <div className="shortcut-row">
              <span>Dashboard küçült/aç</span>
              <kbd>D</kbd>
            </div>
            <div className="shortcut-row">
              <span>Aylık takvim</span>
              <kbd>C</kbd>
            </div>
            <div className="shortcut-row">
              <span>Ara ve Yaklaşanlar</span>
              <kbd>Ctrl+K</kbd>
            </div>
          </div>
        )}

        {menuOpen && (
          <div className="footer-popover">
            <button
              type="button"
              className="dropdown-item"
              onClick={() => {
                exportAgendaToJsonFile(allItems, categories);
                setMenuOpen(false);
              }}
            >
              <span className="dropdown-icon-label">
                <Download size={13} /> Yedekle (JSON)
              </span>
            </button>
            <button
              type="button"
              className="dropdown-item"
              onClick={() => {
                fileInputRef.current?.click();
                setMenuOpen(false);
              }}
            >
              <span className="dropdown-icon-label">
                <Upload size={13} /> Yedekten Yükle
              </span>
            </button>
            {window.ajandaAPI?.isDesktop && (
              <>
                <div className="dropdown-divider" />
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    window.ajandaAPI?.openDataFolder();
                    setMenuOpen(false);
                  }}
                >
                  <span className="dropdown-icon-label">
                    <FolderOpen size={13} /> Veri Klasörünü Aç
                  </span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </footer>
  );
};
