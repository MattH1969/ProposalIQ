export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth-options';
import { AppHeader } from '@/components/app-header';
import { ChatClient } from './_components/chat-client';

export default async function ChatPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <AppHeader />
      <ChatClient />
    </div>
  );
}
