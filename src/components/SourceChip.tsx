import type { SourceId } from '@/lib/types';
import { SOURCE_META } from './sources';

export function SourceChip({ source, label }: { source: SourceId; label?: string }) {
  const meta = SOURCE_META[source];
  const name = label ?? meta?.name ?? source;
  return (
    <span className="source-chip">
      <span className="source-chip__dot" style={{ background: meta?.color ?? '#555' }} aria-hidden="true">
        {meta?.initial ?? name.slice(0, 1)}
      </span>
      <span>{name}</span>
    </span>
  );
}
