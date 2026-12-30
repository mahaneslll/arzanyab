const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Convert ASCII digits in a string to Persian digits. */
export function faDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

/** 12500000 -> «۱۲٬۵۰۰٬۰۰۰» */
export function faNumber(n: number): string {
  const s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return faDigits(s);
}

export function faToman(n: number): string {
  return `${faNumber(n)} تومان`;
}

/** Human short form used in spoken/aria text: «۳۱ میلیون و ۴۰۰ هزار تومان» */
export function faTomanWords(n: number): string {
  const million = Math.floor(n / 1_000_000);
  const thousand = Math.floor((n % 1_000_000) / 1000);
  const parts: string[] = [];
  if (million) parts.push(`${faNumber(million)} میلیون`);
  if (thousand) parts.push(`${faNumber(thousand)} هزار`);
  if (!parts.length) return faToman(n);
  return `${parts.join(' و ')} تومان`;
}

export function faRating(r: number): string {
  return faDigits(r.toFixed(1)).replace('.', '٫');
}

export function discountPercent(price: number, original?: number): number | null {
  if (!original || original <= price) return null;
  const p = Math.round(((original - price) / original) * 100);
  return p >= 1 ? p : null;
}
