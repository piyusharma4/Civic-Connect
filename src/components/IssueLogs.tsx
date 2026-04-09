import React, { useEffect, useState } from 'react';
import {
  ClipboardList,
  Filter,
  ChevronDown,
  MapPin,
  Clock,
  ThumbsUp,
  AlertTriangle,
  CheckCircle2,
  Shield,
  Search,
  ArrowUpDown,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';
import { Issue, IssueStatus } from '../types';
import { db, collection, onSnapshot, handleFirestoreError, OperationType } from '../firebase';

interface IssueLogsProps {
  onIssueClick: (issue: Issue) => void;
  searchQuery?: string;
}

type SortField = 'timestamp' | 'upvotes' | 'status';
type SortDirection = 'asc' | 'desc';

const STATUS_CONFIG: Record<IssueStatus, { color: string; bg: string; icon: React.ElementType }> = {
  Reported: { color: 'text-blue-600', bg: 'bg-blue-50 border-blue-100', icon: Shield },
  Validated: { color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100', icon: Shield },
  Resolved: { color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100', icon: CheckCircle2 },
  Hazard: { color: 'text-red-600', bg: 'bg-red-50 border-red-100', icon: AlertTriangle },
};

const CATEGORIES = ['All', 'Roads', 'Sanitation', 'Lighting', 'Parks'] as const;
const STATUSES = ['All', 'Reported', 'Validated', 'Resolved', 'Hazard'] as const;

export const IssueLogs: React.FC<IssueLogsProps> = ({ onIssueClick, searchQuery: externalSearch = '' }) => {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [localSearch, setLocalSearch] = useState('');

  // Merge: TopBar search takes priority, otherwise use the local filter search
  const searchQuery = externalSearch || localSearch;
  const [sortField, setSortField] = useState<SortField>('timestamp');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'issues'),
      (snapshot) => {
        const issueList: Issue[] = [];
        snapshot.forEach((doc) => {
          issueList.push({ id: doc.id, ...doc.data() } as Issue);
        });
        setIssues(issueList);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'issues');
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const filtered = issues
    .filter((issue) => {
      if (filterCategory !== 'All' && issue.category !== filterCategory) return false;
      if (filterStatus !== 'All' && issue.status !== filterStatus) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          issue.title.toLowerCase().includes(q) ||
          issue.description.toLowerCase().includes(q) ||
          issue.author.toLowerCase().includes(q) ||
          issue.location.address.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      const dir = sortDirection === 'asc' ? 1 : -1;
      if (sortField === 'timestamp') {
        return dir * (new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      }
      if (sortField === 'upvotes') {
        return dir * (a.upvotes - b.upvotes);
      }
      // status sort: Hazard > Reported > Validated > Resolved
      const statusOrder: Record<string, number> = { Hazard: 0, Reported: 1, Validated: 2, Resolved: 3 };
      return dir * ((statusOrder[a.status] ?? 4) - (statusOrder[b.status] ?? 4));
    });

  const statusCounts = issues.reduce(
    (acc, issue) => {
      acc[issue.status] = (acc[issue.status] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-10 h-10 text-accent-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-surface-base overflow-hidden page-gradient">
      {/* Header */}
      <div className="shrink-0 pt-20 px-6 pb-4 border-b border-indigo-100/50">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-500/20">
              <ClipboardList className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">Issue Logs</h1>
              <p className="text-xs text-ink-muted/70 mt-0.5">
                {filtered.length} of {issues.length} issues
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all border',
              showFilters
                ? 'bg-indigo-50 text-indigo-600 border-indigo-200'
                : 'bg-white text-ink-muted border-ink/10 hover:bg-surface-low'
            )}
          >
            <Filter className="w-3.5 h-3.5" />
            Filters
            <ChevronDown className={cn('w-3 h-3 transition-transform', showFilters && 'rotate-180')} />
          </button>
        </div>

        {/* Status summary pills */}
        <div className="flex gap-2 flex-wrap mb-3">
          {(['Reported', 'Validated', 'Hazard', 'Resolved'] as IssueStatus[]).map((status) => {
            const config = STATUS_CONFIG[status];
            const Icon = config.icon;
            return (
              <button
                key={status}
                onClick={() => setFilterStatus(filterStatus === status ? 'All' : status)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold border transition-all',
                  filterStatus === status ? config.bg + ' ' + config.color + ' border-current' : 'bg-white border-ink/5 text-ink-muted hover:bg-surface-low'
                )}
              >
                <Icon className="w-3 h-3" />
                {status} ({statusCounts[status] || 0})
              </button>
            );
          })}
        </div>

        {/* Filter panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="card-elevated rounded-xl p-4 space-y-4">
                {/* Search within logs */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted/40" />
                  <input
                    type="text"
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                    placeholder="Search issues by title, description, author..."
                    className="w-full bg-surface-low border-0 rounded-lg py-2.5 pl-10 pr-4 text-xs focus:ring-2 focus:ring-blue-500/20 transition-all"
                  />
                </div>

                {/* Category filter */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-2">
                    Category
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setFilterCategory(cat)}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                          filterCategory === cat
                            ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white border-transparent shadow-sm shadow-indigo-500/20'
                            : 'border-ink/10 text-ink-muted hover:bg-surface-low'
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sort controls */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-2">
                    Sort By
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {([
                      { field: 'timestamp' as SortField, label: 'Date' },
                      { field: 'upvotes' as SortField, label: 'Upvotes' },
                      { field: 'status' as SortField, label: 'Status' },
                    ]).map(({ field, label }) => (
                      <button
                        key={field}
                        onClick={() => toggleSort(field)}
                        className={cn(
                          'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                          sortField === field
                            ? 'bg-indigo-50 text-indigo-600 border-indigo-200'
                            : 'border-ink/10 text-ink-muted hover:bg-surface-low'
                        )}
                      >
                        <ArrowUpDown className="w-3 h-3" />
                        {label}
                        {sortField === field && (
                          <span className="text-[8px]">{sortDirection === 'asc' ? '↑' : '↓'}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Issue List */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-ink-muted opacity-40">
            <ClipboardList className="w-12 h-12 mb-3" />
            <p className="font-bold text-sm">No issues found</p>
            <p className="text-xs mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          filtered.map((issue, index) => {
            const config = STATUS_CONFIG[issue.status];
            const StatusIcon = config.icon;
            return (
              <motion.div
                key={issue.id}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: index * 0.03 }}
                onClick={() => onIssueClick(issue)}
                className="card-elevated p-4 cursor-pointer group transition-all"
              >
                <div className="flex gap-4">
                  {/* Image thumbnail */}
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-surface-highest shrink-0">
                    {issue.imageUrl ? (
                      <img
                        src={issue.imageUrl}
                        alt={issue.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <MapPin className="w-5 h-5 text-ink-muted/20" />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="text-sm font-bold text-ink truncate group-hover:text-blue-600 transition-colors">
                        {issue.title}
                      </h3>
                      <span
                        className={cn(
                          'shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border',
                          config.bg,
                          config.color
                        )}
                      >
                        <StatusIcon className="w-2.5 h-2.5" />
                        {issue.status}
                      </span>
                    </div>

                    <p className="text-[11px] text-ink-muted line-clamp-1 mb-2">{issue.description}</p>

                    <div className="flex items-center gap-4 text-[10px] text-ink-muted/60 font-medium">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {issue.location.address}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(issue.timestamp).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" />
                        {issue.upvotes}
                      </span>
                      <span className="px-1.5 py-0.5 bg-surface-low rounded text-[9px] font-bold uppercase">
                        {issue.category}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
};
