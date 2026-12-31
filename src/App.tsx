import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { PostcardModal } from './components/PostcardModal';
import { ReportModal } from './components/ReportModal';
import { WelcomeSplash } from './components/WelcomeSplash';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { VerticalReaderPage } from './pages/VerticalReaderPage';
import { PoemDetailPage } from './pages/PoemDetailPage';
import { CollectionDetailPage, CollectionsPage } from './pages/CollectionsPage';
import { AuthorProfilePage, AuthorsPage } from './pages/AuthorsPage';
import {
  AboutPage,
  CategoriesPage,
  ContactPage,
  DailyVersePage,
  LegalPage,
} from './pages/StaticPages';
import { AuthPage } from './pages/AuthPage';
import { ReaderDashboardPage } from './pages/ReaderDashboardPage';
import { AuthorStudioPage } from './pages/AuthorStudioPage';

const BOOK_EASE = [0.22, 1, 0.36, 1] as const;

function getRouteKey(route: ReturnType<typeof useApp>['route']): string {
  switch (route.name) {
    case 'poem':
      return `poem:${route.slug}`;
    case 'collection':
      return `collection:${route.collectionId}`;
    case 'author':
      return `author:${route.username}`;
    case 'legal':
      return `legal:${route.doc}`;
    case 'auth':
      return `auth:${route.mode ?? 'login'}`;
    case 'read':
      return `read:${route.collectionId ?? 'all'}`;
    case 'studio':
      return 'studio';
    case 'admin':
      return 'admin';
    default:
      return route.name;
  }
}

function AppShell() {
  const { route, toast, isAdmin, authorMode } = useApp();
  const [coverRevealed, setCoverRevealed] = React.useState(false);

  const renderPage = () => {
    switch (route.name) {
      case 'home':
        return <HomePage coverRevealed={coverRevealed} />;
      case 'explore':
        return <ExplorePage initialCategory={route.category} initialQuery={route.query} />;
      case 'read':
        return <VerticalReaderPage initialSlug={route.slug} collectionId={route.collectionId} />;
      case 'poem':
        return <PoemDetailPage slug={route.slug} />;
      case 'collections':
        return <CollectionsPage />;
      case 'collection':
        return <CollectionDetailPage collectionId={route.collectionId} />;
      case 'authors':
        return <AuthorsPage />;
      case 'author':
        return <AuthorProfilePage username={route.username} />;
      case 'categories':
        return <CategoriesPage />;
      case 'daily':
        return <DailyVersePage />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'legal':
        return <LegalPage doc={route.doc} />;
      case 'auth':
        return <AuthPage mode={route.mode} />;
      case 'reader':
        return <ReaderDashboardPage initialTab={route.tab} />;
      case 'studio':
        return isAdmin && authorMode ? <AuthorStudioPage initialTab={route.tab} /> : <HomePage coverRevealed={coverRevealed} />;
      case 'admin':
        return isAdmin && authorMode ? <AuthorStudioPage initialTab="admin" /> : <HomePage coverRevealed={coverRevealed} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] dark:bg-[#161412] text-[#1F1B18] dark:text-[#EFEAE2] transition-colors duration-300">
      <WelcomeSplash onStartExit={() => setCoverRevealed(true)} />
      <Navbar />
      <div className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={getRouteKey(route)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.34, ease: BOOK_EASE }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </div>
      <Footer />
      <PostcardModal />
      <ReportModal />

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.28, ease: BOOK_EASE }}
            className={`fixed bottom-16 md:bottom-6 right-6 z-50 px-5 py-3 text-xs font-medium rounded-2xl border backdrop-blur-md shadow-[0_14px_38px_-12px_rgba(31,27,24,0.38)] max-w-sm ${
              toast.tone === 'error'
                ? 'bg-[#2B1B1A]/95 text-[#FAF7F2] border-red-800/80'
                : 'bg-[#1F1B18]/95 text-[#FAF7F2] dark:bg-[#EFEAE2]/95 dark:text-[#161412] border-[#B49A68]/65 dark:border-[#C9AF7C]/65'
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AppProvider>
          <AppShell />
        </AppProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
