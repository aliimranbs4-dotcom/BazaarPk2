import { useState } from 'react';
import { Bell, ChevronDown, Menu, Moon, Sun, X } from 'lucide-react';
import { Announcement, AppView, NotificationItem } from '../types/marketplace';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  activeView: AppView;
  darkMode: boolean;
  announcement: Announcement | null;
  notifications: NotificationItem[];
  onNavigate: (view: AppView) => void;
  onToggleDark: () => void;
  onMarkNotifRead: (id: string) => void;
  onDismissAnnouncement: () => void;
}

export function Header({
  activeView,
  darkMode,
  announcement,
  notifications,
  onNavigate,
  onToggleDark,
  onMarkNotifRead,
  onDismissAnnouncement,
}: HeaderProps) {
  const { user, profile, isAdmin, signInWithGoogle, signOut, signingIn } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { view: AppView; label: string }[] = [
    { view: 'marketplace', label: 'Marketplace' },
    { view: 'auctions', label: 'Auctions' },
    { view: 'services', label: 'Services' },
    { view: 'news', label: 'News' },
    { view: 'guide', label: 'Guide' },
  ];

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMenuOpen(false);
    setMobileOpen(false);
    setNotifOpen(false);
  };

  return (
    <>
      {announcement && (
        <div className="bg-emerald-950 text-emerald-50 text-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="truncate font-medium">{announcement.title}</span>
              <button
                type="button"
                onClick={() => handleNav((announcement.ctaView as AppView) || 'news')}
                className="underline underline-offset-2 text-emerald-200 hover:text-white whitespace-nowrap shrink-0"
              >
                {announcement.ctaLabel || 'Learn more'}
              </button>
            </div>
            <button
              type="button"
              onClick={onDismissAnnouncement}
              aria-label="Dismiss announcement"
              className="text-emerald-200 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur border-b border-stone-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="font-display text-xl font-semibold tracking-tight text-stone-900 dark:text-zinc-100 whitespace-nowrap shrink-0 hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors"
          >
            BazarPk
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-zinc-400">
            {navItems.map((item) => {
              const isActive = activeView === item.view;
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive
                      ? 'border-emerald-800 dark:border-emerald-400 text-stone-900 dark:text-zinc-100'
                      : 'border-transparent hover:text-stone-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Account menu when signed in, Sign in when guest) */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="relative flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setMenuOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative w-9 h-9 rounded-lg border border-stone-200 dark:border-zinc-800 flex items-center justify-center text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-800 text-white text-[10px] font-mono flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span className="max-w-[110px] truncate">
                    {profile?.displayName?.split(' ')[0] || 'Account'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {notifOpen && (
                  <div className="absolute right-12 top-12 w-80 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl shadow-lg p-3 space-y-2 z-50">
                    <div className="flex items-center justify-between px-2 py-1 border-b border-stone-100 dark:border-zinc-800">
                      <span className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                        Notifications
                      </span>
                      <span className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                        {unreadCount} unread
                      </span>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-stone-500 dark:text-zinc-400 py-6 text-center">
                        You are all caught up.
                      </p>
                    ) : (
                      <div className="max-h-72 overflow-y-auto divide-y divide-stone-100 dark:divide-zinc-800">
                        {notifications.slice(0, 10).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              onMarkNotifRead(n.id);
                              if (n.linkView) handleNav(n.linkView as AppView);
                            }}
                            className={`w-full text-left px-2 py-2.5 hover:bg-stone-50 dark:hover:bg-zinc-800/60 transition-colors ${
                              n.read ? 'opacity-70' : ''
                            }`}
                          >
                            <p className="text-xs font-semibold text-stone-900 dark:text-zinc-100">
                              {n.title}
                            </p>
                            <p className="text-xs text-stone-600 dark:text-zinc-400 mt-0.5 line-clamp-2">
                              {n.body}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {menuOpen && (
                  <div className="absolute right-0 top-12 w-56 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-xl shadow-lg py-1.5 z-50 text-sm">
                    <button
                      type="button"
                      onClick={() => handleNav('buyer')}
                      className="w-full text-left px-4 py-2 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      Buyer Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('seller')}
                      className="w-full text-left px-4 py-2 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      Seller Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('messages')}
                      className="w-full text-left px-4 py-2 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      Messages
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleNav('admin')}
                        className="w-full text-left px-4 py-2 font-medium text-emerald-800 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      >
                        Admin Control Panel
                      </button>
                    )}
                    <div className="my-1 border-t border-stone-100 dark:border-zinc-800" />
                    <button
                      type="button"
                      onClick={onToggleDark}
                      className="w-full text-left px-4 py-2 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 flex items-center justify-between"
                    >
                      <span>{darkMode ? 'Light mode' : 'Dark mode'}</span>
                      {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOut();
                      }}
                      className="w-full text-left px-4 py-2 text-red-700 dark:text-red-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
              >
                {signingIn ? 'Signing in...' : 'Sign in'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden w-10 h-10 rounded-lg border border-stone-200 dark:border-zinc-800 flex items-center justify-center text-stone-700 dark:text-zinc-200"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className="block w-full text-left px-3 py-2.5 text-sm font-medium text-stone-800 dark:text-zinc-200 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onToggleDark}
              className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium text-stone-800 dark:text-zinc-200 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900"
            >
              <span>{darkMode ? 'Light mode' : 'Dark mode'}</span>
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        )}
      </header>
    </>
  );
}
