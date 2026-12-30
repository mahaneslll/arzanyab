import type { SourceId } from '@/lib/types';

export const SOURCE_META: Record<SourceId, { name: string; initial: string; color: string }> = {
  torob: { name: 'ترب', initial: 'ت', color: '#C2410C' },
  digikala: { name: 'دیجی‌کالا', initial: 'د', color: '#D61F3C' },
  emalls: { name: 'ایمالز', initial: 'ا', color: '#1D5FB4' },
  basalam: { name: 'باسلام', initial: 'ب', color: '#B4530B' },
  snappshop: { name: 'اسنپ‌شاپ', initial: 'ا', color: '#0F8A55' },
};

export function sourceName(id: SourceId, fallback?: string): string {
  return SOURCE_META[id]?.name ?? fallback ?? id;
}
