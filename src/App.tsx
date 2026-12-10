import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { PostcardModal } from './components/PostcardModal';
import { ReportModal } from './components/ReportModal';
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

function AppShell() {
  const { route, toast, isAdmin, authorMode } = useApp();

  const renderPage = () => {
    switch (route.name) {
      case 'home':
        return <HomePage />;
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
        return isAdmin && authorMode ? <AuthorStudioPage initialTab={route.tab} /> : <HomePage />;
      case 'admin':
        return isAdmin && authorMode ? <AuthorStudioPage initialTab="admin" /> : <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] dark:bg-[#161412] text-[#1F1B18] dark:text-[#EFEAE2]">
      <Navbar />
      <div className="flex-1">{renderPage()}</div>
      <Footer />
      <PostcardModal />
      <ReportModal />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-16 md:bottom-6 right-6 z-50 px-5 py-3 text-xs font-medium border shadow-lg max-w-sm ${
            toast.tone === 'error'
              ? 'bg-[#2B1B1A] text-[#FAF7F2] border-red-800'
              : 'bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] border-[#8C3B2B] dark:border-[#C9735B]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
