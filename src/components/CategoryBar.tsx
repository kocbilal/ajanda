import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Category } from '../types/agenda';
import { CATEGORY_COLOR_PALETTE } from '../utils/storage';

interface CategoryBarProps {
  categories: Category[];
  activeCategoryId: string | null;
  dayCategoryCounts: Map<string, number>;
  onSelectCategory: (catId: string | null) => void;
  onAddCategory: (name: string, color: string) => Category | null;
  onDeleteCategory: (catId: string) => void;
}

export const CategoryBar: React.FC<CategoryBarProps> = ({
  categories,
  activeCategoryId,
  dayCategoryCounts,
  onSelectCategory,
  onAddCategory,
  onDeleteCategory,
}) => {
  const [managerOpen, setManagerOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!managerOpen) return;
    requestAnimationFrame(() => inputRef.current?.focus());
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setManagerOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setManagerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [managerOpen]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = onAddCategory(newName, selectedColor);
    if (created) {
      setNewName('');
      const nextIdx =
        (CATEGORY_COLOR_PALETTE.indexOf(selectedColor as (typeof CATEGORY_COLOR_PALETTE)[number]) +
          1) %
        CATEGORY_COLOR_PALETTE.length;
      setSelectedColor(CATEGORY_COLOR_PALETTE[nextIdx]);
    }
  };

  return (
    <div className="category-bar-wrap" ref={wrapRef}>
      <div className="category-bar" role="tablist" aria-label="Kategori filtresi">
        <button
          type="button"
          className={`cat-filter-pill ${activeCategoryId === null ? 'is-active' : ''}`}
          onClick={() => onSelectCategory(null)}
        >
          <span>Tümü</span>
        </button>

        {categories.map((cat) => {
          const isActive = activeCategoryId === cat.id;
          const count = dayCategoryCounts.get(cat.id) ?? 0;

          return (
            <button
              key={cat.id}
              type="button"
              className={`cat-filter-pill ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelectCategory(isActive ? null : cat.id)}
              style={
                isActive
                  ? {
                      background: `${cat.color}1f`,
                      color: cat.color,
                      boxShadow: `inset 0 0 0 1px ${cat.color}44`,
                    }
                  : undefined
              }
            >
              <span className="cat-dot" style={{ background: cat.color }} />
              <span>{cat.name}</span>
              {count > 0 && <span className="cat-pill-count">{count}</span>}
            </button>
          );
        })}

        <button
          type="button"
          className={`cat-add-trigger ${managerOpen ? 'is-active' : ''}`}
          onClick={() => setManagerOpen((v) => !v)}
          title="Kategorileri yönet / yeni ekle"
          aria-label="Kategori ekle"
        >
          <Plus size={12} strokeWidth={2.4} />
        </button>
      </div>

      {managerOpen && (
        <div className="cat-manager-popover" role="dialog" aria-label="Kategorileri yönet">
          <div className="cat-manager-header">
            <span>Kategoriler</span>
            <button
              type="button"
              className="icon-btn-xs"
              onClick={() => setManagerOpen(false)}
              aria-label="Kapat"
            >
              <X size={12} />
            </button>
          </div>

          <form className="cat-create-form" onSubmit={handleCreate}>
            <div className="cat-create-row">
              <input
                ref={inputRef}
                type="text"
                className="cat-create-input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Yeni kategori adı..."
                maxLength={24}
              />
              <button type="submit" className="mini-btn-primary" disabled={!newName.trim()}>
                Ekle
              </button>
            </div>

            <div className="cat-color-row">
              {CATEGORY_COLOR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  className={`cat-color-swatch ${selectedColor === hex ? 'is-selected' : ''}`}
                  style={{ background: hex }}
                  onClick={() => setSelectedColor(hex)}
                  aria-label={`Renk ${hex}`}
                />
              ))}
            </div>
          </form>

          {categories.length > 0 && (
            <div className="cat-manager-list">
              {categories.map((cat) => (
                <div key={cat.id} className="cat-manager-item">
                  <span className="cat-manager-name">
                    <span className="cat-dot" style={{ background: cat.color }} />
                    <span>{cat.name}</span>
                  </span>
                  <button
                    type="button"
                    className="icon-btn-xs is-danger-hover"
                    onClick={() => onDeleteCategory(cat.id)}
                    title="Kategoriyi sil"
                    aria-label={`${cat.name} sil`}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
