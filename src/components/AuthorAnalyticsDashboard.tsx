import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Clock,
  Download,
  Eye,
  Heart,
  RefreshCw,
  Repeat,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { formatDuration, formatShortVisitorId, getTodayDayKey } from '../lib/analytics';
import { formatUserFirestoreError } from '../lib/firebase';
import { formatEditorialDate } from '../lib/utils';
import { fetchAuthorAnalyticsData } from '../services/firestoreService';
import type {
  AnalyticsDailyRecord,
  AnalyticsPoemViewRecord,
  AnalyticsVisitorRecord,
  AppNotification,
  AuthorAnalyticsPayload,
  Poem,
} from '../types';

type DateRange = 'all' | '30d' | '7d';
type TrendMetric = 'siteVisits' | 'poemViews' | 'readSeconds' | 'returningVisits';
type CompareMetric = 'views' | 'readSeconds' | 'returningReaders';
type SortField = 'title' | 'views' | 'uniqueReaders' | 'returningReaders' | 'readSeconds' | 'avgSeconds' | 'likes';

interface PoemMetricRow {
  poem: Poem;
  trackedViews: number;
  legacyViews: number;
  displayViews: number;
  uniqueReaders: number;
  returningReaders: number;
  returnVisits: number;
  sharedArrivals: number;
  readSeconds: number;
  avgSeconds: number;
  likes: number;
  bookmarks: number;
  shares: number;
  comments: number;
}

interface AuthorAnalyticsDashboardProps {
  poems: Poem[];
  notifications: AppNotification[];
  followers: number;
  onEditPoem: (poem: Poem) => void;
  onViewPoem: (slug: string) => void;
  onComposePoem: () => void;
}

function getDayCutoffIso(range: DateRange): string | null {
  if (range === 'all') return null;
  const days = range === '7d' ? 7 : 30;
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - (days - 1));
  return getTodayDayKey(d);
}

function formatShortDayLabel(dayKey: string): string {
  const parts = dayKey.split('-');
  if (parts.length !== 3) return dayKey;
  const date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AuthorAnalyticsDashboard({
  poems,
  notifications,
  followers,
  onEditPoem,
  onViewPoem,
  onComposePoem,
}: AuthorAnalyticsDashboardProps) {
  const [data, setData] = useState<AuthorAnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('siteVisits');
  const [compareMetric, setCompareMetric] = useState<CompareMetric>('views');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('views');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const payload = await fetchAuthorAnalyticsData();
      setData(payload);
    } catch (err) {
      setErrorMsg(formatUserFirestoreError(err, 'Unable to load author analytics right now.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const cutoffDay = useMemo(() => getDayCutoffIso(dateRange), [dateRange]);
  const cutoffTimestamp = useMemo(() => {
    if (!cutoffDay) return null;
    return `${cutoffDay}T00:00:00.000Z`;
  }, [cutoffDay]);

  const sourcePoems = useMemo(() => {
    const map = new Map<string, Poem>();
    poems.forEach((p) => map.set(p.poemId, p));
    if (data?.poems) {
      data.poems.forEach((p) => {
        if (!map.has(p.poemId)) {
          map.set(p.poemId, p);
        } else {
          // Prefer live studio stats merged with any authoritative counts from fetchAuthorAnalyticsData
          const existing = map.get(p.poemId)!;
          map.set(p.poemId, {
            ...p,
            likeCount: Math.max(existing.likeCount, p.likeCount),
            bookmarkCount: Math.max(existing.bookmarkCount, p.bookmarkCount),
            shareCount: Math.max(existing.shareCount, p.shareCount),
            viewCount: Math.max(existing.viewCount, p.viewCount),
            commentCount: existing.commentCount ?? p.commentCount ?? 0,
          });
        }
      });
    }
    return Array.from(map.values());
  }, [data, poems]);

  const poemById = useMemo(() => {
    const map = new Map<string, Poem>();
    sourcePoems.forEach((p) => map.set(p.poemId, p));
    return map;
  }, [sourcePoems]);

  const filteredDaily: AnalyticsDailyRecord[] = useMemo(() => {
    const list = data?.daily ?? [];
    if (!cutoffDay) return list;
    return list.filter((d) => d.dayKey >= cutoffDay);
  }, [data, cutoffDay]);

  const filteredVisitors: AnalyticsVisitorRecord[] = useMemo(() => {
    const list = data?.visitors ?? [];
    if (!cutoffTimestamp) return list;
    return list.filter((v) => (v.lastSeenAt ?? '') >= cutoffTimestamp);
  }, [data, cutoffTimestamp]);

  const filteredPoemViews: AnalyticsPoemViewRecord[] = useMemo(() => {
    const list = data?.poemViews ?? [];
    if (!cutoffTimestamp) return list;
    return list.filter((pv) => (pv.lastViewedAt ?? '') >= cutoffTimestamp);
  }, [data, cutoffTimestamp]);

  // Aggregate post-wise metrics combining additive analytics + preserved legacy counters transparently
  const poemRows: PoemMetricRow[] = useMemo(() => {
    const byPoem = new Map<
      string,
      {
        trackedViews: number;
        visitors: Set<string>;
        returningVisitors: Set<string>;
        returnVisits: number;
        sharedArrivals: number;
        readSeconds: number;
      }
    >();

    filteredPoemViews.forEach((pv) => {
      if (!byPoem.has(pv.poemId)) {
        byPoem.set(pv.poemId, {
          trackedViews: 0,
          visitors: new Set(),
          returningVisitors: new Set(),
          returnVisits: 0,
          sharedArrivals: 0,
          readSeconds: 0,
        });
      }
      const bucket = byPoem.get(pv.poemId)!;
      bucket.trackedViews += Math.max(0, pv.viewCount);
      if (pv.visitorId) bucket.visitors.add(pv.visitorId);
      if (pv.isReturningVisitor && pv.visitorId) {
        bucket.returningVisitors.add(pv.visitorId);
      }
      bucket.returnVisits += Math.max(0, pv.returnVisits);
      if (pv.isSharedArrival) bucket.sharedArrivals += 1;
      bucket.readSeconds += Math.max(0, pv.readSeconds);
    });

    return sourcePoems.map((poem) => {
      const stats = byPoem.get(poem.poemId);
      const trackedViews = stats?.trackedViews ?? 0;
      const legacyViews = Math.max(0, poem.viewCount);
      const displayViews = dateRange === 'all' ? Math.max(trackedViews, legacyViews) : trackedViews;
      const uniqueReaders = stats?.visitors.size ?? 0;
      const returningReaders = stats?.returningVisitors.size ?? 0;
      const returnVisits = stats?.returnVisits ?? 0;
      const sharedArrivals = stats?.sharedArrivals ?? 0;
      const readSeconds = stats?.readSeconds ?? 0;
      const denom = Math.max(trackedViews, uniqueReaders, 1);
      const avgSeconds = readSeconds > 0 ? Math.round(readSeconds / denom) : 0;

      return {
        poem,
        trackedViews,
        legacyViews,
        displayViews,
        uniqueReaders,
        returningReaders,
        returnVisits,
        sharedArrivals,
        readSeconds,
        avgSeconds,
        likes: poem.likeCount,
        bookmarks: poem.bookmarkCount,
        shares: poem.shareCount,
        comments: poem.commentCount ?? 0,
      };
    });
  }, [dateRange, filteredPoemViews, sourcePoems]);

  // High-level KPIs (zero fabrication — derived strictly from Firestore records)
  const kpis = useMemo(() => {
    const trackedSiteVisits = filteredDaily.reduce((acc, d) => acc + d.siteVisits, 0);
    const trackedPoemViews = filteredDaily.reduce((acc, d) => acc + d.poemViews, 0);
    const trackedReadSeconds = filteredDaily.reduce((acc, d) => acc + d.readSeconds, 0);
    const trackedShares = filteredDaily.reduce((acc, d) => acc + d.shareCount, 0);

    const legacyPoemViews = sourcePoems.reduce((acc, p) => acc + p.viewCount, 0);
    const legacyShares = sourcePoems.reduce((acc, p) => acc + p.shareCount, 0);
    const totalLikes = sourcePoems.reduce((acc, p) => acc + p.likeCount, 0);
    const totalBookmarks = sourcePoems.reduce((acc, p) => acc + p.bookmarkCount, 0);
    const totalComments = sourcePoems.reduce((acc, p) => acc + (p.commentCount ?? 0), 0);

    const totalWebsiteViews =
      dateRange === 'all'
        ? trackedSiteVisits > 0
          ? Math.max(trackedSiteVisits, trackedPoemViews)
          : legacyPoemViews
        : trackedSiteVisits;

    const totalPostViews =
      dateRange === 'all'
        ? Math.max(
            poemRows.reduce((acc, r) => acc + r.trackedViews, 0),
            legacyPoemViews
          )
        : poemRows.reduce((acc, r) => acc + r.trackedViews, 0);

    const uniqueVisitors = filteredVisitors.length;
    const returningVisitorsList = filteredVisitors.filter((v) => v.visitCount >= 2);
    const returningCount = returningVisitorsList.length;
    const newVisitorsCount = Math.max(0, uniqueVisitors - returningCount);
    const returnRate = uniqueVisitors > 0 ? Math.round((returningCount / uniqueVisitors) * 100) : 0;

    const sumVisitorReadSeconds = filteredVisitors.reduce((acc, v) => acc + v.totalReadSeconds, 0);
    const totalReadSeconds = Math.max(trackedReadSeconds, sumVisitorReadSeconds);
    const avgReadSecondsPerView =
      totalPostViews > 0 && totalReadSeconds > 0
        ? Math.round(totalReadSeconds / Math.max(trackedPoemViews || totalPostViews, 1))
        : 0;

    const totalShares = dateRange === 'all' ? Math.max(trackedShares, legacyShares) : trackedShares;
    const signedInVisitors = filteredVisitors.filter((v) => v.isAuthenticatedReader).length;
    const guestVisitors = Math.max(0, uniqueVisitors - signedInVisitors);
    const totalSharedArrivals = filteredPoemViews.filter((pv) => pv.isSharedArrival).length;

    return {
      totalWebsiteViews,
      trackedSiteVisits,
      legacyPoemViews,
      totalPostViews,
      uniqueVisitors,
      returningCount,
      newVisitorsCount,
      returnRate,
      totalReadSeconds,
      avgReadSecondsPerView,
      totalLikes,
      totalBookmarks,
      totalShares,
      totalComments,
      signedInVisitors,
      guestVisitors,
      totalSharedArrivals,
      hasNewAnalytics:
        (data?.visitors.length ?? 0) > 0 ||
        (data?.daily.length ?? 0) > 0 ||
        (data?.poemViews.length ?? 0) > 0,
    };
  }, [data, dateRange, filteredDaily, filteredPoemViews, filteredVisitors, poemRows, sourcePoems]);

  // Daily trend series (up to last 14 recorded days, padded with real zero days inside selected range)
  const trendSeries = useMemo(() => {
    const numDays = dateRange === '7d' ? 7 : 14;
    const dayMap = new Map<string, AnalyticsDailyRecord>();
    filteredDaily.forEach((d) => dayMap.set(d.dayKey, d));

    const result: {
      dayKey: string;
      label: string;
      siteVisits: number;
      poemViews: number;
      readSeconds: number;
      returningVisits: number;
      shareCount: number;
    }[] = [];

    for (let i = numDays - 1; i >= 0; i--) {
      const dt = new Date();
      dt.setUTCDate(dt.getUTCDate() - i);
      const key = getTodayDayKey(dt);
      const rec = dayMap.get(key);
      result.push({
        dayKey: key,
        label: formatShortDayLabel(key),
        siteVisits: rec?.siteVisits ?? 0,
        poemViews: rec?.poemViews ?? 0,
        readSeconds: rec?.readSeconds ?? 0,
        returningVisits: rec?.returningVisits ?? 0,
        shareCount: rec?.shareCount ?? 0,
      });
    }
    return result;
  }, [dateRange, filteredDaily]);

  const maxTrendVal = useMemo(() => {
    return Math.max(1, ...trendSeries.map((d) => d[trendMetric]));
  }, [trendMetric, trendSeries]);

  // Visit frequency histogram for returning visitor insights
  const frequencyBuckets = useMemo(() => {
    const buckets = [
      { label: '1 visit (New)', count: 0 },
      { label: '2 visits', count: 0 },
      { label: '3–5 visits', count: 0 },
      { label: '6+ visits', count: 0 },
    ];
    filteredVisitors.forEach((v) => {
      if (v.visitCount <= 1) buckets[0].count += 1;
      else if (v.visitCount === 2) buckets[1].count += 1;
      else if (v.visitCount <= 5) buckets[2].count += 1;
      else buckets[3].count += 1;
    });
    const maxCount = Math.max(1, ...buckets.map((b) => b.count));
    return buckets.map((b) => ({
      ...b,
      pct: Math.round((b.count / maxCount) * 100),
    }));
  }, [filteredVisitors]);

  // Top post performance highlights
  const highlights = useMemo(() => {
    const mostViewed = [...poemRows].sort(
      (a, b) => b.displayViews - a.displayViews || b.likes - a.likes
    )[0];
    const highestReadTime = [...poemRows].sort(
      (a, b) => b.readSeconds - a.readSeconds || b.displayViews - a.displayViews
    )[0];
    const highestReturning = [...poemRows].sort(
      (a, b) =>
        b.returningReaders - a.returningReaders ||
        b.returnVisits - a.returnVisits ||
        b.displayViews - a.displayViews
    )[0];
    return { mostViewed, highestReadTime, highestReturning };
  }, [poemRows]);

  // Horizontal comparison chart rows (top 6 poems by active metric)
  const compareRows = useMemo(() => {
    const sorted = [...poemRows].sort((a, b) => {
      if (compareMetric === 'readSeconds') return b.readSeconds - a.readSeconds;
      if (compareMetric === 'returningReaders') {
        return b.returningReaders - a.returningReaders || b.returnVisits - a.returnVisits;
      }
      return b.displayViews - a.displayViews;
    });
    const top = sorted.slice(0, 6);
    const maxVal = Math.max(
      1,
      ...top.map((r) =>
        compareMetric === 'readSeconds'
          ? r.readSeconds
          : compareMetric === 'returningReaders'
            ? r.returningReaders
            : r.displayViews
      )
    );
    return { rows: top, maxVal };
  }, [compareMetric, poemRows]);

  // Searchable & sortable table rows
  const tableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? poemRows.filter(
          (r) =>
            r.poem.title.toLowerCase().includes(q) ||
            r.poem.category.toLowerCase().includes(q) ||
            r.poem.status.toLowerCase().includes(q)
        )
      : poemRows;

    return [...filtered].sort((a, b) => {
      const mult = sortDir === 'asc' ? 1 : -1;
      switch (sortField) {
        case 'title':
          return a.poem.title.localeCompare(b.poem.title) * mult;
        case 'views':
          return (a.displayViews - b.displayViews) * mult;
        case 'uniqueReaders':
          return (a.uniqueReaders - b.uniqueReaders) * mult;
        case 'returningReaders':
          return (a.returningReaders - b.returningReaders) * mult;
        case 'readSeconds':
          return (a.readSeconds - b.readSeconds) * mult;
        case 'avgSeconds':
          return (a.avgSeconds - b.avgSeconds) * mult;
        case 'likes':
          return (a.likes - b.likes) * mult;
      }
    });
  }, [poemRows, searchQuery, sortDir, sortField]);

  const returningVisitorsTable = useMemo(() => {
    return [...filteredVisitors]
      .filter((v) => v.visitCount >= 2)
      .sort((a, b) => b.visitCount - a.visitCount || b.totalReadSeconds - a.totalReadSeconds)
      .slice(0, 20);
  }, [filteredVisitors]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'title' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 opacity-45" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#8C3B2B] dark:text-[#C9735B]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#8C3B2B] dark:text-[#C9735B]" />
    );
  };

  const handleExportCsv = () => {
    const headers = [
      'Title',
      'Status',
      'Category',
      'Total Views',
      'Tracked Analytics Views',
      'Legacy Views',
      'Unique Readers',
      'Returning Readers',
      'Return Visits',
      'Shared Link Arrivals',
      'Total Reading Time (s)',
      'Avg Reading Time (s)',
      'Likes',
      'Bookmarks',
      'Notes',
      'Shares',
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...tableRows.map((r) =>
        [
          r.poem.title,
          r.poem.status,
          r.poem.category,
          r.displayViews,
          r.trackedViews,
          r.legacyViews,
          r.uniqueReaders,
          r.returningReaders,
          r.returnVisits,
          r.sharedArrivals,
          r.readSeconds,
          r.avgSeconds,
          r.likes,
          r.bookmarks,
          r.comments,
          r.shares,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `magical-love-analytics-${dateRange}-${getTodayDayKey()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const formatTrendValue = (val: number) => {
    if (trendMetric === 'readSeconds') return formatDuration(val);
    return val.toLocaleString();
  };

  const trendMetricLabel =
    trendMetric === 'siteVisits'
      ? 'Website Views'
      : trendMetric === 'poemViews'
        ? 'Post Views'
        : trendMetric === 'readSeconds'
          ? 'Reading Time'
          : 'Returning Visits';

  return (
    <div className="space-y-10">
      {/* Header Controls Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5DDD0] dark:border-[#2B2622]">
        <div>
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-1">
            Private Author Insights
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl text-[#1F1B18] dark:text-[#EFEAE2]">
            Reader &amp; Traffic Analytics
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Analytics date range"
            className="inline-flex rounded-full border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] p-1 text-xs"
          >
            {(
              [
                { id: 'all' as const, label: 'All Recorded' },
                { id: '30d' as const, label: '30 Days' },
                { id: '7d' as const, label: '7 Days' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                  dateRange === opt.id
                    ? 'bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] shadow-sm'
                    : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadAnalytics}
            disabled={loading}
            aria-label="Refresh analytics"
            className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] text-[#7A6F64] dark:text-[#9C9185] hover:border-[#B49A68] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={tableRows.length === 0}
            className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2 text-xs rounded-full border border-[#E5DDD0] dark:border-[#2B2622] text-[#1F1B18] dark:text-[#EFEAE2] hover:border-[#B49A68] disabled:opacity-45 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-300 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      {/* 6 Primary KPI Cards */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5"
      >
        <div className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
            <span>Total Website Views</span>
            <Eye className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
          </div>
          <p className="font-editorial text-3xl sm:text-4xl tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
            {loading && !data ? '—' : kpis.totalWebsiteViews.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] mt-1.5 tabular-nums">
            {kpis.trackedSiteVisits > 0
              ? `${kpis.trackedSiteVisits.toLocaleString()} tracked sessions`
              : kpis.legacyPoemViews > 0
                ? 'From preserved poem counts'
                : 'Tracking starts on reader visit'}
          </p>
        </div>

        <div className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
            <span>Post-wise Views</span>
            <Sparkles className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
          </div>
          <p className="font-editorial text-3xl sm:text-4xl tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
            {loading && !data ? '—' : kpis.totalPostViews.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] mt-1.5 tabular-nums">
            {sourcePoems.length} {sourcePoems.length === 1 ? 'poem' : 'poems'} · {kpis.totalSharedArrivals} from shared links
          </p>
        </div>

        <div className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
            <span>Unique Visitors</span>
            <Users className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
          </div>
          <p className="font-editorial text-3xl sm:text-4xl tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
            {loading && !data ? '—' : kpis.uniqueVisitors.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] mt-1.5 tabular-nums">
            {kpis.guestVisitors} guest · {kpis.signedInVisitors} signed-in
          </p>
        </div>

        <div className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
            <span>Returning Visitors</span>
            <Repeat className="w-3.5 h-3.5 text-[#B49A68] dark:text-[#C9AF7C]" />
          </div>
          <p className="font-editorial text-3xl sm:text-4xl tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
            {loading && !data ? '—' : kpis.returningCount.toLocaleString()}
          </p>
          <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] mt-1.5 tabular-nums">
            {kpis.uniqueVisitors > 0 ? `${kpis.returnRate}% return rate` : 'No repeat visits yet'}
          </p>
        </div>

        <div className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
            <span>Reader Engagement Time</span>
            <Clock className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
          </div>
          <p className="font-editorial text-3xl sm:text-4xl tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
            {loading && !data ? '—' : formatDuration(kpis.totalReadSeconds)}
          </p>
          <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] mt-1.5 tabular-nums">
            {kpis.avgReadSecondsPerView > 0
              ? `Avg ${formatDuration(kpis.avgReadSecondsPerView)} per view`
              : 'Active reading time tracked live'}
          </p>
        </div>

        <div className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A6F64] dark:text-[#9C9185] mb-2">
            <span>Likes, Notes &amp; Shares</span>
            <Heart className="w-3.5 h-3.5 text-[#8C3B2B] dark:text-[#C9735B]" />
          </div>
          <p className="font-editorial text-3xl sm:text-4xl tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
            {kpis.totalLikes + kpis.totalComments + kpis.totalShares}
          </p>
          <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] mt-1.5 tabular-nums">
            {kpis.totalLikes} likes · {kpis.totalComments} notes · {kpis.totalShares} shares · {followers} followers
          </p>
        </div>
      </motion.div>

      {/* Transparent Backward-Compatibility Note */}
      <div className="rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#F2ECE1]/45 dark:bg-[#1B1815] px-5 py-3.5 flex items-start gap-3 text-xs text-[#6B6157] dark:text-[#AFA497]">
        <ShieldCheck className="w-4 h-4 text-[#8C3B2B] dark:text-[#C9735B] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          All existing poems, likes, notes, bookmarks, and prior view counts remain untouched.
          Unique visitor counts, active reading time, and returning-reader tracking are recorded
          only from real reader visits using anonymous browser identifiers (no names, emails, or
          fabricated history). Shared poem links are strictly read-only for recipients.
        </p>
      </div>

      {/* Daily Trend Bar Chart & Returning Visitor Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="font-editorial text-xl text-[#1F1B18] dark:text-[#EFEAE2]">
                Daily Activity Trend
              </h3>
              <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mt-0.5">
                {trendMetricLabel} across the last {trendSeries.length} days (UTC)
              </p>
            </div>
            <div className="flex flex-wrap gap-1 rounded-full border border-[#E5DDD0] dark:border-[#2B2622] p-1 text-[11px]">
              {(
                [
                  { id: 'siteVisits' as const, label: 'Site Views' },
                  { id: 'poemViews' as const, label: 'Poem Views' },
                  { id: 'readSeconds' as const, label: 'Read Time' },
                  { id: 'returningVisits' as const, label: 'Returning' },
                ]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTrendMetric(m.id)}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    trendMetric === m.id
                      ? 'bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] shadow-sm'
                      : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-52 flex items-end gap-1.5 sm:gap-2 pt-6 pb-2 border-b border-[#EAE2D6] dark:border-[#26211D]">
            {trendSeries.map((point, idx) => {
              const val = point[trendMetric];
              const heightPct = val > 0 ? Math.max(6, Math.round((val / maxTrendVal) * 100)) : 2;
              const isHovered = hoveredDay === point.dayKey;
              return (
                <div
                  key={point.dayKey}
                  className="flex-1 h-full flex flex-col justify-end items-center relative group"
                  onMouseEnter={() => setHoveredDay(point.dayKey)}
                  onMouseLeave={() => setHoveredDay(null)}
                >
                  <AnimatePresence>
                    {isHovered && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 2 }}
                        transition={{ duration: 0.16 }}
                        className="absolute -top-2 -translate-y-full z-10 px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] pointer-events-none tabular-nums shadow-lg"
                      >
                        <span className="block font-medium">{point.label}</span>
                        <span>
                          {trendMetricLabel}: {formatTrendValue(val)}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <motion.div
                    role="img"
                    aria-label={`${point.label}: ${formatTrendValue(val)} ${trendMetricLabel}`}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      duration: 0.45,
                      delay: Math.min(idx * 0.025, 0.25),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`w-full origin-bottom rounded-t-full transition-colors duration-200 ${
                      val === 0
                        ? 'bg-[#EAE2D6] dark:bg-[#26211D]'
                        : trendMetric === 'returningVisits'
                          ? 'bg-[#B49A68] dark:bg-[#C9AF7C]'
                          : 'bg-[#8C3B2B] dark:bg-[#C9735B]'
                    } ${isHovered ? 'opacity-100' : val > 0 ? 'opacity-85' : 'opacity-60'}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-[#8A7E72] dark:text-[#968A7E] mt-2 tabular-nums">
            <span>{trendSeries[0]?.label}</span>
            <span>{trendSeries[Math.floor(trendSeries.length / 2)]?.label}</span>
            <span>{trendSeries[trendSeries.length - 1]?.label}</span>
          </div>
        </div>

        {/* New vs Returning Visitor Breakdown & Repeat Frequency */}
        <div className="xl:col-span-4 luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-6 flex flex-col justify-between gap-6">
          <div>
            <h3 className="font-editorial text-xl text-[#1F1B18] dark:text-[#EFEAE2]">
              New vs Returning
            </h3>
            <p className="text-xs text-[#7A6F64] dark:text-[#9C9185] mt-0.5 mb-5">
              Repeat reader loyalty across recorded sessions
            </p>

            {/* Proportion Bar */}
            <div className="h-3 w-full flex overflow-hidden rounded-full bg-[#EAE2D6] dark:bg-[#26211D] mb-3">
              {kpis.uniqueVisitors > 0 ? (
                <>
                  <div
                    className="h-full bg-[#8C3B2B] dark:bg-[#C9735B] transition-all"
                    style={{
                      width: `${Math.round((kpis.newVisitorsCount / kpis.uniqueVisitors) * 100)}%`,
                    }}
                    title={`New visitors: ${kpis.newVisitorsCount}`}
                  />
                  <div
                    className="h-full bg-[#B49A68] dark:bg-[#C9AF7C] transition-all"
                    style={{
                      width: `${Math.round((kpis.returningCount / kpis.uniqueVisitors) * 100)}%`,
                    }}
                    title={`Returning visitors: ${kpis.returningCount}`}
                  />
                </>
              ) : null}
            </div>

            <div className="flex items-center justify-between text-xs text-[#4F473F] dark:text-[#C9BFB3] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#8C3B2B] dark:bg-[#C9735B] inline-block" />
                New ({kpis.newVisitorsCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B49A68] dark:bg-[#C9AF7C] inline-block" />
                Returning ({kpis.returningCount})
              </span>
            </div>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#7A6F64] dark:text-[#9C9185] mb-3">
              Visit Frequency
            </p>
            <div className="space-y-2.5">
              {frequencyBuckets.map((bucket) => (
                <div key={bucket.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#4F473F] dark:text-[#C9BFB3] tabular-nums">
                    <span>{bucket.label}</span>
                    <span>{bucket.count}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#EAE2D6] dark:bg-[#26211D]">
                    <div
                      className="h-full rounded-full bg-[#1F1B18] dark:bg-[#EFEAE2] transition-all"
                      style={{ width: `${bucket.count > 0 ? Math.max(4, bucket.pct) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3 Post Performance Highlights */}
      {sourcePoems.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {[
            {
              label: 'Most Viewed Poem',
              row: highlights.mostViewed,
              metric: highlights.mostViewed
                ? `${highlights.mostViewed.displayViews.toLocaleString()} views`
                : '—',
              sub: highlights.mostViewed
                ? `${highlights.mostViewed.likes} likes · ${highlights.mostViewed.shares} shares`
                : '',
            },
            {
              label: 'Highest Reading Time',
              row: highlights.highestReadTime,
              metric: highlights.highestReadTime
                ? formatDuration(highlights.highestReadTime.readSeconds)
                : '—',
              sub: highlights.highestReadTime
                ? `Avg ${formatDuration(highlights.highestReadTime.avgSeconds)} per view`
                : '',
            },
            {
              label: 'Top Returning-Reader Poem',
              row: highlights.highestReturning,
              metric: highlights.highestReturning
                ? `${highlights.highestReturning.returningReaders} returning`
                : '—',
              sub: highlights.highestReturning
                ? `${highlights.highestReturning.returnVisits} repeat visits`
                : '',
            },
          ].map((card) => (
            <div
              key={card.label}
              className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#F2ECE1]/35 dark:bg-[#1B1815] p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-[11px] tracking-[0.16em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
                  {card.label}
                </p>
                <p className="font-poetry text-2xl leading-snug text-[#1F1B18] dark:text-[#EFEAE2] line-clamp-2">
                  {card.row?.poem.title || 'No data yet'}
                </p>
              </div>
              <div className="flex items-end justify-between gap-3 pt-3 border-t border-[#E5DDD0] dark:border-[#2B2622]">
                <div>
                  <p className="font-editorial text-xl tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
                    {card.metric}
                  </p>
                  <p className="text-[11px] text-[#7A6F64] dark:text-[#9C9185] tabular-nums">
                    {card.sub}
                  </p>
                </div>
                {card.row && (
                  <button
                    type="button"
                    onClick={() => onEditPoem(card.row!.poem)}
                    className="text-xs text-[#8C3B2B] dark:text-[#C9735B] hover:underline shrink-0 cursor-pointer"
                  >
                    Edit →
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Horizontal Post Comparison Chart */}
      {sourcePoems.length > 0 && (
        <div className="luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-editorial text-xl text-[#1F1B18] dark:text-[#EFEAE2]">
                Post Performance Comparison
              </h3>
              <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
                Top {compareRows.rows.length} poems ranked side by side
              </p>
            </div>
            <div className="flex flex-wrap gap-1 rounded-full border border-[#E5DDD0] dark:border-[#2B2622] p-1 text-[11px]">
              {(
                [
                  { id: 'views' as const, label: 'Views' },
                  { id: 'readSeconds' as const, label: 'Reading Time' },
                  { id: 'returningReaders' as const, label: 'Returning Readers' },
                ]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCompareMetric(m.id)}
                  className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                    compareMetric === m.id
                      ? 'bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] shadow-sm'
                      : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {compareRows.rows.map((row) => {
              const rawVal =
                compareMetric === 'readSeconds'
                  ? row.readSeconds
                  : compareMetric === 'returningReaders'
                    ? row.returningReaders
                    : row.displayViews;
              const widthPct = rawVal > 0 ? Math.max(4, Math.round((rawVal / compareRows.maxVal) * 100)) : 0;
              const displayLabel =
                compareMetric === 'readSeconds'
                  ? formatDuration(rawVal)
                  : compareMetric === 'returningReaders'
                    ? `${rawVal} returning`
                    : `${rawVal.toLocaleString()} views`;
              return (
                <div key={row.poem.poemId} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="font-poetry text-lg text-[#1F1B18] dark:text-[#EFEAE2] truncate">
                      {row.poem.title}
                    </span>
                    <span className="text-xs text-[#7A6F64] dark:text-[#9C9185] shrink-0 tabular-nums">
                      {displayLabel}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EAE2D6] dark:bg-[#26211D] overflow-hidden">
                    <motion.div
                      key={`${row.poem.poemId}-${compareMetric}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-full origin-left ${
                        compareMetric === 'returningReaders'
                          ? 'bg-[#B49A68] dark:bg-[#C9AF7C]'
                          : 'bg-[#8C3B2B] dark:bg-[#C9735B]'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Post-wise Performance Table */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-2xl text-[#1F1B18] dark:text-[#EFEAE2]">
              Post-wise Performance
            </h3>
            <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
              Sort and search individual poem traffic, reading time, and returning-reader engagement
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8A7E72] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search poems..."
              className="w-full pl-9 pr-4 py-2 text-xs rounded-full bg-[#FCF9F4] dark:bg-[#1B1815] border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
            />
          </div>
        </div>

        {sourcePoems.length === 0 ? (
          <div className="luxe-surface rounded-3xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-10 text-center">
            <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-4">
              Publish your first poem to begin tracking views, reading time, and returning readers.
            </p>
            <button
              type="button"
              onClick={onComposePoem}
              className="btn-luxury px-6 py-2.5 text-xs rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] cursor-pointer"
            >
              Compose First Poem
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815]">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5DDD0] dark:border-[#2B2622] text-[11px] uppercase tracking-[0.12em] text-[#7A6F64] dark:text-[#9C9185]">
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => handleSort('title')}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]"
                    >
                      Poem {renderSortIcon('title')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('views')}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]"
                    >
                      Views {renderSortIcon('views')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('uniqueReaders')}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]"
                    >
                      Unique {renderSortIcon('uniqueReaders')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('returningReaders')}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]"
                    >
                      Returning {renderSortIcon('returningReaders')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('readSeconds')}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]"
                    >
                      Read Time {renderSortIcon('readSeconds')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('avgSeconds')}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]"
                    >
                      Avg {renderSortIcon('avgSeconds')}
                    </button>
                  </th>
                  <th className="px-3 py-3 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('likes')}
                      className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]"
                    >
                      Engagement {renderSortIcon('likes')}
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#26211D] text-sm">
                {tableRows.map((row) => (
                  <tr
                    key={row.poem.poemId}
                    className="hover:bg-[#F2ECE1]/45 dark:hover:bg-[#221E1A]/60 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-poetry text-lg leading-snug text-[#1F1B18] dark:text-[#EFEAE2]">
                        {row.poem.title}
                      </p>
                      <p className="text-[11px] text-[#8A7E72] dark:text-[#968A7E] capitalize">
                        <span className="text-[#8C3B2B] dark:text-[#C9735B]">{row.poem.status}</span>
                        {' · '}
                        {row.poem.category}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums">
                      <span className="text-[#1F1B18] dark:text-[#EFEAE2]">
                        {row.displayViews.toLocaleString()}
                      </span>
                      {row.sharedArrivals > 0 && (
                        <span className="block text-[10px] text-[#8A7E72] dark:text-[#968A7E]">
                          {row.sharedArrivals} shared
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-[#4F473F] dark:text-[#C9BFB3]">
                      {row.uniqueReaders}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums">
                      <span className="text-[#4F473F] dark:text-[#C9BFB3]">
                        {row.returningReaders}
                      </span>
                      {row.returnVisits > 0 && (
                        <span className="block text-[10px] text-[#8A7E72] dark:text-[#968A7E]">
                          {row.returnVisits} revisits
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
                      {formatDuration(row.readSeconds)}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-[#7A6F64] dark:text-[#9C9185]">
                      {row.avgSeconds > 0 ? formatDuration(row.avgSeconds) : '—'}
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-xs text-[#7A6F64] dark:text-[#9C9185]">
                      {row.likes}L · {row.bookmarks}B · {row.shares}S
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 text-xs">
                        {row.poem.status === 'published' && (
                          <button
                            type="button"
                            onClick={() => onViewPoem(row.poem.slug)}
                            className="text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2] cursor-pointer"
                          >
                            Read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditPoem(row.poem)}
                          className="text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Privacy-Conscious Returning Visitors Log */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-editorial text-2xl text-[#1F1B18] dark:text-[#EFEAE2]">
              Returning Readers
            </h3>
            <p className="text-xs text-[#7A6F64] dark:text-[#9C9185]">
              Anonymized identifiers for visitors who have opened Magical Love more than once
            </p>
          </div>
          <span className="text-xs text-[#7A6F64] dark:text-[#9C9185] inline-flex items-center gap-1.5 tabular-nums">
            <Share2 className="w-3.5 h-3.5" />
            {kpis.totalSharedArrivals} visits via shared links
          </span>
        </div>

        {returningVisitorsTable.length === 0 ? (
          <div className="luxe-surface rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815] p-8 text-center text-sm text-[#7A6F64] dark:text-[#9C9185]">
            {kpis.hasNewAnalytics
              ? 'No repeat visitors recorded in this time window yet.'
              : 'Returning-reader activity will appear automatically as readers revisit your book.'}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FCF9F4] dark:bg-[#1B1815]">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5DDD0] dark:border-[#2B2622] text-[11px] uppercase tracking-[0.12em] text-[#7A6F64] dark:text-[#9C9185]">
                  <th className="px-4 py-3 font-medium">Reader ID</th>
                  <th className="px-3 py-3 font-medium text-right">Visits</th>
                  <th className="px-3 py-3 font-medium text-right">Total Read Time</th>
                  <th className="px-3 py-3 font-medium">Last Poem Read</th>
                  <th className="px-3 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Last Seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#26211D] text-xs">
                {returningVisitorsTable.map((v) => {
                  const lastPoem = v.lastPoemId ? poemById.get(v.lastPoemId) : undefined;
                  return (
                    <tr
                      key={v.visitorId}
                      className="hover:bg-[#F2ECE1]/45 dark:hover:bg-[#221E1A]/60 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-[#1F1B18] dark:text-[#EFEAE2] tabular-nums">
                        {formatShortVisitorId(v.visitorId)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#1F1B18] dark:text-[#EFEAE2]">
                        {v.visitCount}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#4F473F] dark:text-[#C9BFB3]">
                        {formatDuration(v.totalReadSeconds)}
                      </td>
                      <td className="px-3 py-3 text-[#4F473F] dark:text-[#C9BFB3] max-w-[200px] truncate">
                        {lastPoem ? lastPoem.title : 'Browsing Cover / Contents'}
                      </td>
                      <td className="px-3 py-3 text-[#7A6F64] dark:text-[#9C9185]">
                        {v.isAuthenticatedReader ? 'Signed-in' : 'Guest'}
                      </td>
                      <td className="px-4 py-3 text-right text-[#7A6F64] dark:text-[#9C9185] whitespace-nowrap">
                        {v.lastSeenAt ? formatEditorialDate(v.lastSeenAt) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preserved Recent Reader Engagement Feed */}
      <div>
        <h3 className="font-editorial text-2xl text-[#1F1B18] dark:text-[#EFEAE2] mb-4">
          Recent Reader Engagement
        </h3>
        {notifications.length === 0 ? (
          <p className="text-sm text-[#7A6F64] dark:text-[#9C9185]">
            Real-time reader likes, comments, and new followers will appear here as readers engage
            with your published poems.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DDD0] dark:divide-[#2B2622] border-t border-b border-[#E5DDD0] dark:border-[#2B2622]">
            {notifications.slice(0, 8).map((n) => (
              <div key={n.notificationId} className="py-3.5 text-sm flex justify-between gap-4">
                <span>{n.message}</span>
                <span className="text-xs text-[#7A6F64] shrink-0">
                  {formatEditorialDate(n.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
