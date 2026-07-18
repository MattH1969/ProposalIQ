import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { redirect } from 'next/navigation';
import { AppHeader } from '@/components/app-header';
import { ContentLibraryClient } from './_components/content-library-client';

export const dynamic = 'force-dynamic';

export default async function ContentLibraryPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
        <ContentLibraryClient />
      </main>
    </div>
  );
}
