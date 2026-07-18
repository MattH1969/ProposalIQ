'use client';

import { signOut, useSession } from 'next-auth/react';
import {
  LogOut,
  LayoutDashboard,
  Library,
  User,
  UserCog,
  Sparkles,
  Terminal,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export function AppHeader() {
  const { data: session } = useSession() || {};
  const pathname = usePathname();

  const isAdmin = (session?.user as any)?.role === 'admin';

  const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/chat', label: 'Chat', icon: Sparkles },
    { href: '/content-library', label: 'Content Library', icon: Library },
    { href: '/cli', label: 'CLI', icon: Terminal },
    ...(isAdmin ? [{ href: '/admin', label: 'Admin', icon: UserCog }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 bg-card/80 backdrop-blur-md border-b border-border">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 h-14">
        {/* Left: Both logos inline */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <Link href="/dashboard" className="flex-shrink-0" title="Vanguard Cloud Services">
            <div className="relative h-7 w-[100px]">
              <Image
                src="/vanguard-logo.png"
                alt="Vanguard Cloud Services"
                fill
                className="object-contain"
                priority
              />
            </div>
          </Link>
          <div className="h-6 w-px bg-border hidden md:block" />
          <Link href="/" className="flex-shrink-0 hidden md:block" title="Proposal IQ — Home">
            <div className="relative h-8 w-[140px]">
              <Image
                src="/proposaliq-logo-v2.svg"
                alt="Proposal IQ"
                fill
                className="object-contain"
                priority
              />
            </div>
          </Link>
        </div>

        {/* Center: Navigation */}
        <nav className="flex items-center gap-1 flex-1 justify-center min-w-0 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium transition-colors flex-shrink-0',
                  isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
                title={item.label}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden lg:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: User info and sign out */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="hidden md:flex items-center gap-2 text-sm text-muted-foreground">
            <User className="h-4 w-4" />
            <span className="hidden lg:inline truncate max-w-[140px]">{session?.user?.name ?? session?.user?.email ?? ''}</span>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden xl:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
