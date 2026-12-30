import { Suspense } from 'react';
import { SearchApp } from '@/components/SearchApp';

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SearchApp />
    </Suspense>
  );
}
