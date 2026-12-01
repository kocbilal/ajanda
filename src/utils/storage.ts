import { AgendaItem, Category, PersistedAgendaData, TaskNoteEntry } from '../types/agenda';
import { addDays, getTodayKey } from './date';

const WEB_STORAGE_KEY = 'ajanda_v1_data';
export const CURRENT_DATA_VERSION = 3;

export const CATEGORY_COLOR_PALETTE = [
  '#007aff', // System Blue
  '#af52de', // System Purple
  '#ff3b30', // System Red
  '#ff9500', // System Orange
  '#34c759', // System Green
  '#30b0c7', // System Teal
  '#5856d6', // System Indigo
  '#ff2d55', // System Pink
] as const;

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-work', name: 'İş', color: '#007aff' },
  { id: 'cat-personal', name: 'Kişisel', color: '#af52de' },
  { id: 'cat-project', name: 'Proje', color: '#30b0c7' },
  { id: 'cat-finance', name: 'Finans', color: '#34c759' },
  { id: 'cat-urgent', name: 'Acil', color: '#ff3b30' },
];

function migrateItem(raw: AgendaItem): AgendaItem {
  let notes: TaskNoteEntry[] = Array.isArray(raw.notes)
    ? raw.notes.filter((n) => n && typeof n.text === 'string' && n.text.trim())
    : [];

  // Migrate legacy single `note` field cleanly into the timeline array
  if (notes.length === 0 && typeof raw.note === 'string' && raw.note.trim()) {
    notes = [
      {
        id: `note-migrated-${raw.id}`,
        text: raw.note.trim(),
        date: raw.createdDate || raw.scheduledDate,
        createdAt: raw.createdAt || new Date().toISOString(),
      },
    ];
  }

  return {
    ...raw,
    note: undefined,
    notes,
    categoryId: raw.categoryId ?? null,
    deadlineDate: typeof raw.deadlineDate === 'string' ? raw.deadlineDate : null,
    deferredFrom: typeof raw.deferredFrom === 'string' ? raw.deferredFrom : null,
    deferredUntil: typeof raw.deferredUntil === 'string' ? raw.deferredUntil : null,
    updatedAt: raw.updatedAt ?? raw.completedAt ?? raw.createdAt ?? new Date().toISOString(),
  };
}

function createSampleItems(todayKey: string): AgendaItem[] {
  const nowIso = new Date().toISOString();
  const d4 = addDays(todayKey, -4);
  const d2 = addDays(todayKey, -2);
  const d1 = addDays(todayKey, -1);

  return [
    {
      id: 'sample-1',
      title: 'Aylık bütçe ve fatura kontrolünü tamamla',
      categoryId: 'cat-finance',
      notes: [
        {
          id: 'sample-n1',
          text: 'Elektrik, internet ve bulut abonelikleri listelendi',
          date: d4,
          createdAt: `${d4}T09:30:00.000Z`,
        },
        {
          id: 'sample-n2',
          text: 'Kurumsal fatura PDF dokümanları muhasebeden istendi',
          date: d2,
          createdAt: `${d2}T14:15:00.000Z`,
        },
        {
          id: 'sample-n3',
          text: 'Son onay bekleniyor, ödeme talimatı hazırlanacak',
          date: d1,
          createdAt: `${d1}T16:40:00.000Z`,
        },
      ],
      scheduledDate: d4,
      createdDate: d4,
      completedDate: null,
      completedAt: null,
      createdAt: `${d4}T09:00:00.000Z`,
      flagged: true,
      order: 1,
    },
    {
      id: 'sample-2',
      title: 'Tasarım revizyon notlarını ekibe gönder',
      categoryId: 'cat-project',
      notes: [
        {
          id: 'sample-n4',
          text: 'Mobil ekran düzeni için revize kararları toparlandı',
          date: d1,
          createdAt: `${d1}T11:20:00.000Z`,
        },
      ],
      scheduledDate: d1,
      createdDate: d1,
      completedDate: null,
      completedAt: null,
      createdAt: `${d1}T11:00:00.000Z`,
      order: 2,
    },
    {
      id: 'sample-3',
      title: 'Haftalık iş planını ve öncelikleri netleştir',
      categoryId: 'cat-work',
      notes: [],
      scheduledDate: todayKey,
      createdDate: todayKey,
      completedDate: null,
      completedAt: null,
      createdAt: nowIso,
      order: 3,
    },
    {
      id: 'sample-4',
      title: 'Sabah e-postalarını yanıtla ve notları arşivle',
      categoryId: 'cat-work',
      notes: [],
      scheduledDate: todayKey,
      createdDate: todayKey,
      completedDate: todayKey,
      completedAt: nowIso,
      createdAt: nowIso,
      order: 4,
    },
    {
      id: 'sample-5',
      title: 'Müşteri sunumu için ön hazırlık yap',
      categoryId: 'cat-project',
      notes: [
        {
          id: 'sample-n5',
          text: 'İleri tarihli örnek görev — sunum akışı eklenecek',
          date: todayKey,
          createdAt: nowIso,
        },
      ],
      scheduledDate: addDays(todayKey, 2),
      createdDate: todayKey,
      completedDate: null,
      completedAt: null,
      createdAt: nowIso,
      order: 5,
    },
  ];
}

export async function loadAgendaData(): Promise<{
  version: number;
  items: AgendaItem[];
  categories: Category[];
  deletedIds: Record<string, string>;
  deletedCategoryIds: Record<string, string>;
  hasDismissedSample: boolean;
}> {
  const today = getTodayKey();
  try {
    let raw: PersistedAgendaData | null = null;
    if (window.ajandaAPI?.isDesktop) {
      raw = await window.ajandaAPI.loadData();
    } else {
      const str = localStorage.getItem(WEB_STORAGE_KEY);
      if (str) raw = JSON.parse(str) as PersistedAgendaData;
    }

    if (raw && Array.isArray(raw.items)) {
      const categories =
        Array.isArray(raw.categories) && raw.categories.length > 0
          ? raw.categories
          : DEFAULT_CATEGORIES;
      return {
        version: CURRENT_DATA_VERSION,
        items: raw.items.map(migrateItem),
        categories,
        deletedIds: raw.deletedIds && typeof raw.deletedIds === 'object' ? raw.deletedIds : {},
        deletedCategoryIds:
          raw.deletedCategoryIds && typeof raw.deletedCategoryIds === 'object'
            ? raw.deletedCategoryIds
            : {},
        hasDismissedSample: raw.hasDismissedSample ?? true,
      };
    }
  } catch (err) {
    console.error('Ajanda verisi yüklenemedi:', err);
  }

  return {
    version: CURRENT_DATA_VERSION,
    items: createSampleItems(today),
    categories: DEFAULT_CATEGORIES,
    deletedIds: {},
    deletedCategoryIds: {},
    hasDismissedSample: false,
  };
}

export async function saveAgendaData(data: PersistedAgendaData): Promise<void> {
  try {
    if (window.ajandaAPI?.isDesktop) {
      await window.ajandaAPI.saveData(data);
    } else {
      localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(data));
    }
  } catch (err) {
    console.error('Ajanda verisi kaydedilemedi:', err);
  }
}

export function exportAgendaToJsonFile(items: AgendaItem[], categories: Category[]): void {
  const payload: PersistedAgendaData = {
    version: CURRENT_DATA_VERSION,
    items,
    categories,
    hasDismissedSample: true,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ajanda-yedek-${getTodayKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedJson(
  text: string
): { items: AgendaItem[]; categories?: Category[] } | null {
  try {
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : parsed?.items;
    if (!Array.isArray(list)) return null;

    const valid: AgendaItem[] = list
      .filter(
        (x) =>
          x &&
          typeof x.id === 'string' &&
          typeof x.title === 'string' &&
          typeof x.scheduledDate === 'string'
      )
      .map((x, idx) =>
        migrateItem({
          id: x.id,
          title: x.title,
          note: typeof x.note === 'string' ? x.note : undefined,
          notes: Array.isArray(x.notes) ? x.notes : undefined,
          categoryId: typeof x.categoryId === 'string' ? x.categoryId : null,
          scheduledDate: x.scheduledDate,
          deadlineDate: typeof x.deadlineDate === 'string' ? x.deadlineDate : null,
          createdDate: typeof x.createdDate === 'string' ? x.createdDate : x.scheduledDate,
          deferredFrom: typeof x.deferredFrom === 'string' ? x.deferredFrom : null,
          deferredUntil: typeof x.deferredUntil === 'string' ? x.deferredUntil : null,
          completedDate: typeof x.completedDate === 'string' ? x.completedDate : null,
          completedAt: typeof x.completedAt === 'string' ? x.completedAt : null,
          createdAt: typeof x.createdAt === 'string' ? x.createdAt : new Date().toISOString(),
          flagged: Boolean(x.flagged),
          order: typeof x.order === 'number' ? x.order : idx + 1,
        })
      );

    const categories: Category[] | undefined = Array.isArray(parsed?.categories)
      ? parsed.categories.filter(
          (c: unknown): c is Category =>
            Boolean(c) &&
            typeof (c as Category).id === 'string' &&
            typeof (c as Category).name === 'string' &&
            typeof (c as Category).color === 'string'
        )
      : undefined;

    return { items: valid, categories };
  } catch {
    return null;
  }
}
