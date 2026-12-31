import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
import { MiniLovebird } from './MiniLovebird';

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
  const [isScrolling, setIsScrolling] = useState(false);
  const [scrollDirection, setScrollDirection] = useState<'right' | 'left'>('right');
  const [activeSection, setActiveSection] = useState<'cover' | 'about' | 'contents' | 'poems'>('cover');
  const menuRef = useRef<HTMLDivElement>(null);
  const lastScrollYRef = useRef(0);
  const scrollStopTimerRef = useRef<number | null>(null);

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
      const currentY = window.scrollY;
      const scrollable =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setScrollProgress(scrollable <= 0 ? 0 : Math.min(1, Math.max(0, currentY / scrollable)));

      const delta = currentY - lastScrollYRef.current;
      if (Math.abs(delta) > 1.5) {
        setScrollDirection(delta > 0 ? 'right' : 'left');
        setIsScrolling(true);
        if (scrollStopTimerRef.current !== null) {
          window.clearTimeout(scrollStopTimerRef.current);
        }
        scrollStopTimerRef.current = window.setTimeout(() => {
          setIsScrolling(false);
          if (currentY <= 2) {
            setScrollDirection('right');
          }
        }, 210);
      }
      lastScrollYRef.current = currentY;

      if (route.name === 'home') {
        const poemsEl = document.getElementById('poems');
        const contentsEl = document.getElementById('contents');
        const aboutEl = document.getElementById('about');
        const y = currentY + 140;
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
    lastScrollYRef.current = window.scrollY;
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (scrollStopTimerRef.current !== null) {
        window.clearTimeout(scrollStopTimerRef.current);
      }
    };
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
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/90 dark:bg-[#141210]/90 backdrop-blur-md border-b border-[#DFD6C7]/90 dark:border-[#2B2622] shadow-[0_4px_24px_-20px_rgba(31,27,24,0.35)] transition-colors duration-200">
        <div className="max-w-[1200px] mx-auto px-3.5 sm:px-8 h-[48px] sm:h-[52px] flex items-center justify-between gap-2.5 sm:gap-6">
          {/* Zone 1: Book Title Wordmark */}
          <button
            type="button"
            onClick={() => jumpToBookSection('cover')}
            className="min-w-0 inline-flex items-center gap-2 sm:gap-2.5 font-editorial italic text-[18px] sm:text-[25px] leading-none tracking-[-0.01em] text-[#1F1B18] dark:text-[#F4EFE7] hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C3B2B]"
          >
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rotate-45 border border-[#B49A68] dark:border-[#C9AF7C] shrink-0"
            />
            <span className="truncate">
              <span className="sm:hidden">Magical Love</span>
              <span className="hidden sm:inline">The Collection of Poems</span>
            </span>
          </button>

          {/* Zone 2: Book Navigation (Cover · Contents · Poems · About) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-[12px] tracking-[0.12em] uppercase text-[#7A6F64] dark:text-[#9C9185]"
          >
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8C3B2B] ${
                  item.active ? 'text-[#1F1B18] dark:text-[#F4EFE7] font-medium' : ''
                }`}
              >
                {item.label}
                {item.active && (
                  <motion.span
                    layoutId="nav-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                    className="absolute left-0 right-0 -bottom-0.5 h-px bg-gradient-to-r from-[#8C3B2B] via-[#B49A68] to-[#8C3B2B] dark:from-[#C9735B] dark:via-[#D4B67B] dark:to-[#C9735B]"
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: LinkedIn Corner Link + Quiet Account Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0" ref={menuRef}>
            <a
              href={linkedinHref}
              target="_blank"
              rel="noreferrer"
              aria-label="Visit author's LinkedIn profile"
              className="btn-luxury inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-auto sm:px-4 sm:py-1.5 rounded-full text-[11px] tracking-[0.08em] uppercase font-medium border border-[#DFD6C7] dark:border-[#322C27] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] hover:text-[#8C3B2B] dark:hover:text-[#D4B67B] whitespace-nowrap"
            >
              <Linkedin className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">LinkedIn</span>
            </a>

            {isAdmin && authorMode && (
              <button
                type="button"
                onClick={() => navigate({ name: 'studio', tab: 'compose' })}
                className="btn-luxury hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[11px] tracking-[0.08em] uppercase font-medium bg-[#8C3B2B] text-[#FAF7F2] dark:bg-[#C9735B] dark:text-[#161412] hover:opacity-92 whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Studio</span>
              </button>
            )}

            {!firebaseUser ? (
              <button
                type="button"
                onClick={() => navigate({ name: 'auth', mode: 'login' })}
                className="btn-luxury px-3.5 sm:px-5 h-9 sm:h-auto sm:py-1.5 rounded-full text-[11px] tracking-[0.08em] sm:tracking-[0.1em] uppercase font-medium whitespace-nowrap shrink-0 bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9AF7C] dark:hover:text-[#141210] cursor-pointer"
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
                  className="btn-luxury px-3 sm:px-4 h-9 sm:h-auto sm:py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 border border-[#DFD6C7] dark:border-[#322C27] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#B49A68] dark:hover:border-[#C9AF7C] cursor-pointer max-w-[108px] sm:max-w-[140px] truncate"
                >
                  {displayName}
                  {unreadCount > 0 ? ` (${unreadCount})` : ''}
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: 'top right' }}
                      className="absolute right-0 mt-2.5 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#FCF9F4]/98 dark:bg-[#1B1815]/98 backdrop-blur-md border border-[#DFD6C7] dark:border-[#2E2924] shadow-[0_20px_50px_-16px_rgba(31,27,24,0.3)] py-2 z-50 overflow-hidden"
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
                            className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-[0.14em] border ${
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

                    <div className="py-1 px-1.5 space-y-0.5">
                      {isAdmin && authorMode && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpen(false);
                              navigate({ name: 'studio', tab: 'compose' });
                            }}
                            className="w-full px-3 py-2 rounded-xl text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 transition-colors cursor-pointer"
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
                            className="w-full px-3 py-2 rounded-xl text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 transition-colors cursor-pointer"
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
                            className="w-full px-3 py-2 rounded-xl text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 transition-colors cursor-pointer"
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
                        className="w-full px-3 py-2 rounded-xl text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 transition-colors cursor-pointer"
                      >
                        <Library className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B]" />
                        Reader Library
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={toggleTheme}
                        className="w-full px-3 py-2 rounded-xl text-left text-sm text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 transition-colors cursor-pointer"
                      >
                        {prefs.theme === 'dark' ? (
                          <Sun className="w-4 h-4 text-[#C9735B]" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#8C3B2B]" />
                        )}
                        {prefs.theme === 'dark' ? 'Daylight Paper' : 'Evening Reading'}
                      </button>
                    </div>

                    <div className="border-t border-[#EAE2D6] dark:border-[#28231F] pt-1 px-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          signOutUser();
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-sm text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] hover:bg-[#F2ECE1] dark:hover:bg-[#24201C] flex items-center gap-3 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Bird-Led Gilded Reading Progress Ribbon */}
        <div
          className="relative h-[22px] sm:h-[20px] w-full flex items-end overflow-visible pointer-events-none select-none"
          aria-hidden="true"
        >
          {/* Quiet hairline track across full header width */}
          <div className="relative w-full h-[2.5px] bg-[#E5DDD0]/45 dark:bg-[#2B2622]/70">
            {/* Active gilded ribbon stretching from left edge right under the bird */}
            <div
              className="scroll-bird-ribbon h-full origin-left transition-[width] duration-100 ease-out rounded-r-full"
              style={{
                width: `calc(${scrollProgress} * (100% - 34px) + 17px)`,
              }}
            />

            {/* Soft warm glow bead leading the ribbon right under the bird's feet */}
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#B49A68]/35 dark:bg-[#D4B67B]/45 blur-[2px] transition-[left] duration-100 ease-out"
              style={{
                left: `calc(${scrollProgress} * (100% - 34px) + 17px)`,
              }}
            />

            {/* Little traveling lovebird — starts at left, moves left→right with the line as page scrolls */}
            <div
              className="absolute bottom-[1px] z-50 transition-[left] duration-100 ease-out will-change-[left]"
              style={{
                left: `calc(${scrollProgress} * (100% - 34px) + 4px)`,
              }}
            >
              <MiniLovebird
                variant="gliding"
                isMoving={isScrolling}
                direction={scrollDirection}
                className="w-[24px] h-[20px] sm:w-[26px] sm:h-[22px]"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Book Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 min-h-[56px] pb-[env(safe-area-inset-bottom)] bg-[#FAF7F2]/94 dark:bg-[#141210]/94 backdrop-blur-md border-t border-[#DFD6C7] dark:border-[#2B2622] grid grid-cols-5"
      >
        <button
          type="button"
          onClick={() => jumpToBookSection('cover')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] whitespace-nowrap ${
            route.name === 'home' && activeSection === 'cover'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <Home className="w-[18px] h-[18px]" />
          <span>Cover</span>
        </button>
        <button
          type="button"
          onClick={() => jumpToBookSection('contents')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] whitespace-nowrap ${
            route.name === 'home' && activeSection === 'contents'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <ListOrdered className="w-[18px] h-[18px]" />
          <span>Contents</span>
        </button>
        <button
          type="button"
          onClick={() => navigate({ name: 'read' })}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] whitespace-nowrap ${
            (route.name === 'home' && activeSection === 'poems') ||
            route.name === 'poem' ||
            route.name === 'explore'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <BookOpen className="w-[18px] h-[18px]" />
          <span>Poems</span>
        </button>
        <button
          type="button"
          onClick={() => jumpToBookSection('about')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] whitespace-nowrap ${
            (route.name === 'home' && activeSection === 'about') || route.name === 'about'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <Feather className="w-[18px] h-[18px]" />
          <span>About</span>
        </button>
        <button
          type="button"
          onClick={() =>
            firebaseUser
              ? navigate({ name: isAdmin && authorMode ? 'studio' : 'reader' })
              : navigate({ name: 'auth', mode: 'login' })
          }
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] whitespace-nowrap ${
            route.name === 'reader' || route.name === 'studio' || route.name === 'admin'
              ? 'text-[#8C3B2B] dark:text-[#C9735B] font-medium'
              : 'text-[#7A6F64] dark:text-[#9C9185]'
          }`}
        >
          <User className="w-[18px] h-[18px]" />
          <span>{firebaseUser ? (isAdmin && authorMode ? 'Studio' : 'Account') : 'Sign In'}</span>
        </button>
      </nav>
    </>
  );
}
