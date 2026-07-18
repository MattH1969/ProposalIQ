export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { AppHeader } from '@/components/app-header';
import { AdminDashboardClient } from './_components/admin-dashboard-client';

export default async function AdminPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect('/login');

  // Check admin role from DB
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
  if (user?.role !== 'admin') redirect('/dashboard');

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <AdminDashboardClient />
    </div>
  );
}
