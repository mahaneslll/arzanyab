import type { SourceReport } from './api-types';
import { faDigits } from './fa';

const TEXT: Record<SourceReport['status'], string> = {
  ok: '',
  blocked: 'در دسترس نبود',
  error: 'خطا داشت',
  timeout: 'دیر جواب داد',
};

export function SourceStatus({ sources }: { sources: SourceReport[] }) {
  if (!sources.length) return null;
  return (
    <section className="status" aria-labelledby="status-h">
      <h2 id="status-h" className="status__h">
        سایت‌هایی که گشتیم
      </h2>
      <ul className="status__list">
        {sources.map((s) => (
          <li key={s.id} className={`status__item is-${s.status}`}>
            <span className="status__dot" aria-hidden="true" />
            {s.name}:{' '}
            {s.status === 'ok' ? (s.count ? `${faDigits(s.count)} نتیجه` : 'چیزی پیدا نشد') : TEXT[s.status]}
          </li>
        ))}
      </ul>
    </section>
  );
}
