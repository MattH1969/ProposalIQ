export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth-options';
import { AppHeader } from '@/components/app-header';
import { ApiTokensClient } from './_components/api-tokens-client';

export default async function ApiTokensPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="max-w-[900px] mx-auto px-4 sm:px-6 py-8">
        <ApiTokensClient />
      </main>
    </div>
  );
}
