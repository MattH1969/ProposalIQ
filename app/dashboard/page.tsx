import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { redirect } from 'next/navigation';
import { AppHeader } from '@/components/app-header';
import { DashboardClient } from './_components/dashboard-client';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
        <DashboardClient />
      </main>
    </div>
  );
}
