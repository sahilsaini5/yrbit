import type { Metadata } from 'next';
import { NotFoundScreen } from '@/components/NotFoundScreen';

export const metadata: Metadata = {
  title: 'Not found · yearbit',
};

export default function NotFound() {
  return (
    <main>
      <NotFoundScreen />
    </main>
  );
}
