import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Feather,
  Home,
  Library,
  Linkedin,
  ListOrdered,
  LogOut,
  Moon,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Navbar() {
  const {
    route,
    navigate,
    firebaseUser,
    userProfile,
    isAdmin,
    authorMode,
    toggleAuthorMode,
    prefs,
    toggleTheme,
    signOutUser,
    notifications,
    bookSettings,
  } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<'cover' | 'about' | 'contents' | 'poems'>('cover');
  const menuRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    let ticking = false;
    const updateProgress = () => {
      const scrollable =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setScrollProgress(scrollable <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / scrollable)));

      if (route.name === 'home') {
        const poemsEl = document.getElementById('poems');
        const contentsEl = document.getElementById('contents');
        const aboutEl = document.getElementById('about');
        const y = window.scrollY + 140;
        if (poemsEl && y >= poemsEl.offsetTop) {
          setActiveSection('poems');
        } else if (contentsEl && y >= contentsEl.offsetTop) {
          setActiveSection('contents');
        } else if (aboutEl && y >= aboutEl.offsetTop) {
          setActiveSection('about');
        } else {
          setActiveSection('cover');
        }
      }
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateProgress);
      }
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [route]);

  if (route.name === 'read') {
    return null;
  }

  const jumpToBookSection = (sectionId: 'cover' | 'about' | 'contents' | 'poems') => {
    if (route.name !== 'home') {
      navigate({ name: 'home' });
      window.setTimeout(() => {
        if (sectionId === 'cover') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);
      return;
    }
    if (sectionId === 'cover') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navItems: { label: string; active: boolean; action: () => void }[] = [
    {
      label: 'Cover',
      active: route.name === 'home' && activeSection === 'cover',
      action: () => jumpToBookSection('cover'),
    },
    {
      label: 'Contents',
      active: route.name === 'home' && activeSection === 'contents',
      action: () => jumpToBookSection('contents'),
    },
    {
      label: 'Poems',
      active:
        (route.name === 'home' && activeSection === 'poems') ||
        route.name === 'poem' ||
        route.name === 'explore',
      action: () => navigate({ name: 'read' }),
    },
    {
      label: 'About',
      active: (route.name === 'home' && activeSection === 'about') || route.name === 'about',
      action: () => jumpToBookSection('about'),
    },
  ];

  const displayName = userProfile?.displayName || firebaseUser?.displayName || 'Account';
  const linkedinHref = bookSettings.linkedinUrl?.trim() || 'https://www.linkedin.com/';

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/92 dark:bg-[#161412]/92 backdrop-blur-sm border-b border-[#E5DDD0] dark:border-[#2B2622] transition-colors duration-200">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Book Title Wordmark */}
          <button
            type="button"
            onClick={() => jumpToBookSection('cover')}
            className="font-editorial italic text-[22px] sm:text-[24px] tracking-[-0.01em] text-[#1F1B18] dark:text-[#F4EFE7] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C3B2B]"
          >
            The Collection of Poems
          </button>

          {/* Zone 2: Book Navigation (Cover · Contents · Poems · About) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-[13px] tracking-[0.02em] text-[#7A6F64] dark:text-[#9C9185]"
          >
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C3B2B] ${
                  item.active
                    ? 'text-[#1F1B18] dark:text-[#EFEAE2] font-medium after:content-[""] after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-px after:bg-[#8C3B2B] dark:after:bg-[#C9735B]'
                    : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: LinkedIn Corner Link + Quiet Account Menu */}
          <div className="flex items-center gap-3 shrink-0" ref={menuRef}>
            <a
              href={linkedinHref}
              target="_blank"
              rel="noreferrer"
              aria-label="Visit author's LinkedIn profile"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border border-[#DFD6C7] dark:border-[#2E2924] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] hover:text-[#8C3B2B] dark:hover:text-[#C9735B] transition-colors whitespace-nowrap"
            >
              <Linkedin className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">LinkedIn</span>
            </a>

            {isAdmin && authorMode && (
              <button
                type="button"
                onClick={() => navigate({ name: 'studio', tab: 'compose' })}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-[#8C3B2B] text-[#FAF7F2] dark:bg-[#C9735B] dark:text-[#161412] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Studio</span>
              </button>
            )}

            {!firebaseUser ? (
              <button
                type="button"
                onClick={() => navigate({ name: 'auth', mode: 'login' })}
                className="px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors duration-150 cursor-pointer"
              >
                Sign In
              </button>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="px-3 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0 border border-[#DFD6C7] dark:border-[#322C27] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#8C3B2B] dark:hover:border-[#C9735B] transition-colors cursor-pointer max-w-[140px] truncate"
                >
                  {displayName}
                  {unreadCount > 0 ? ` (${unreadCount})` : ''}
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 bg-[#FCF9F4] dark:bg-[#1B1815] border border-[#DFD6C7] dark:border-[#2E2924] shadow-lg py-2 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-[#EAE2D6] dark:border-[#28231F]">
                      <p className="text-sm font-medium text-[#1F1B18] dark:text-[#F4EFE7] truncate">
                        {displayName}
                      </p>
                      <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] truncate mt-0.5">
                        {isAdmin
                          ? authorMode
                            ? 'Author Mode · Active'
                            : 'Reader View'
                          : 'Reader Account'}
                      </p>
                    </div>

                    {/* Private Author Mode Switch — Visible Exclusively to the Author */}
                    {isAdmin && (
                      <div className="px-4 py-2.5 border-b border-[#EAE2D6] dark:border-[#28231F] bg-[#F2ECE1]/45 dark:bg-[#221E1A]/60">
                        <button
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={authorMode}
                          onClick={toggleAuthorMode}
                          className="w-full flex items-center justify-between text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2.5 font-medium">
                            <Feather className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
                            Author Mode
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] border ${
                              authorMode
                                ? 'bg-[#8C3B2B] text-[#FAF7F2] border-[#8C3B2B] dark:bg-[#C9735B] dark:text-[#161412] dark:border-[#C9735B]'
                                : 'border-[#DFD6C7] dark:border-[#3A332C] text-[#7A6F64] dark:text-[#9C9185]'
                            }`}
                          >
                            {authorMode ? 'On' : 'Off'}
                          </span>
                        </button>
                      </div>
                    )}

                    <div className="py-1">
                      {isAdmin && authorMode && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpen(false);
                              navigate({ name: 'studio', tab: 'compose' });
                            }}
                            className="w-full px-4 py-2.5 text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
                            Compose New Poem
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpen(false);
                              navigate({ name: 'studio', tab: 'overview' });
                            }}
                            className="w-full px-4 py-2.5 text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 cursor-pointer"
                          >
                            <Feather className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
                            Author &amp; Admin Studio
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpen(false);
                              navigate({ name: 'studio', tab: 'book' });
                            }}
                            className="w-full px-4 py-2.5 text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 cursor-pointer"
                          >
                            <Shield className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
                            Edit About &amp; LinkedIn
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate({ name: 'reader', tab: 'library' });
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 cursor-pointer"
                      >
                        <Library className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
                        Reader Library
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleTheme}
                        className="w-full px-4 py-2.5 text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 cursor-pointer"
                      >
                        {prefs.theme === 'dark' ? (
                          <Sun className="w-4 h-4 text-[#C9735B]" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#8C3B2B]" />
                        )}
                        {prefs.theme === 'dark' ? 'Daylight Paper' : 'Evening Reading'}
                      </button>
                    </div>

                    <div className="border-t border-[#EAE2D6] dark:border-[#28231F] pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          signOutUser();
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Hairline Reading Progress Bar */}
        <div className="h-[2px] w-full bg-transparent overflow-hidden" aria-hidden="true">
          <div
            className="h-full w-full bg-[#8C3B2B] dark:bg-[#C9735B] origin-left transition-transform duration-150 ease-out"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      </header>

      {/* Mobile Bottom Book Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#FAF7F2]/95 dark:bg-[#161412]/95 backdrop-blur-sm border-t border-[#E5DDD0] dark:border-[#2B2622] grid grid-cols-5"
      >
        <button
          type="button"
          onClick={() => jumpToBookSection('cover')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
            route.name === 'home' && activeSection === 'cover'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Cover</span>
        </button>
        <button
          type="button"
          onClick={() => jumpToBookSection('contents')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
            route.name === 'home' && activeSection === 'contents'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <ListOrdered className="w-4 h-4" />
          <span>Contents</span>
        </button>
        <button
          type="button"
          onClick={() => navigate({ name: 'read' })}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] text-[#7A6F64] dark:text-[#9C9185]"
        >
          <BookOpen className="w-4 h-4" />
          <span>Poems</span>
        </button>
        <button
          type="button"
          onClick={() => jumpToBookSection('about')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
            (route.name === 'home' && activeSection === 'about') || route.name === 'about'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <Feather className="w-4 h-4" />
          <span>About</span>
        </button>
        <button
          type="button"
          onClick={() =>
            firebaseUser
              ? navigate({ name: isAdmin && authorMode ? 'studio' : 'reader' })
              : navigate({ name: 'auth', mode: 'login' })
          }
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] ${
            route.name === 'reader' || route.name === 'studio' || route.name === 'admin'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <User className="w-4 h-4" />
          <span>{firebaseUser ? (isAdmin && authorMode ? 'Studio' : 'Account') : 'Sign In'}</span>
        </button>
      </nav>
    </>
  );
}
