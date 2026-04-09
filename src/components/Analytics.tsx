import React, { useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Shield,
  MapPin,
  Users,
  Clock,
  ThumbsUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/src/lib/utils';
import { Issue, IssueStatus } from '../types';

interface AnalyticsProps {
  issues: Issue[];
  searchQuery?: string;
}

const STATUS_COLORS: Record<IssueStatus, string> = {
  Reported: 'bg-blue-500',
  Validated: 'bg-amber-500',
  Resolved: 'bg-emerald-500',
  Hazard: 'bg-red-500',
};

export const Analytics: React.FC<AnalyticsProps> = ({ issues: rawIssues, searchQuery = '' }) => {
  const issues = useMemo(() => {
    if (!searchQuery.trim()) return rawIssues;
    const q = searchQuery.toLowerCase();
    return rawIssues.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.author.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.location.address.toLowerCase().includes(q)
    );
  }, [rawIssues, searchQuery]);

  const stats = useMemo(() => {
    const total = issues.length;
    const byStatus: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const byMonth: Record<string, number> = {};
    let totalUpvotes = 0;
    let totalComments = 0;

    issues.forEach((issue) => {
      byStatus[issue.status] = (byStatus[issue.status] || 0) + 1;
      byCategory[issue.category] = (byCategory[issue.category] || 0) + 1;
      totalUpvotes += issue.upvotes || 0;
      totalComments += issue.comments?.length || 0;

      const month = new Date(issue.timestamp).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
      });
      byMonth[month] = (byMonth[month] || 0) + 1;
    });

    const resolved = byStatus['Resolved'] || 0;
    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
    const avgUpvotes = total > 0 ? (totalUpvotes / total).toFixed(1) : '0';
    const uniqueAuthors = new Set(issues.map((i) => i.authorUid)).size;

    // Top reporters
    const authorCounts: Record<string, { name: string; count: number }> = {};
    issues.forEach((issue) => {
      if (!authorCounts[issue.authorUid]) {
        authorCounts[issue.authorUid] = { name: issue.author, count: 0 };
      }
      authorCounts[issue.authorUid].count++;
    });
    const topReporters = Object.values(authorCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Most upvoted issues
    const mostUpvoted = [...issues].sort((a, b) => b.upvotes - a.upvotes).slice(0, 5);

    return {
      total,
      byStatus,
      byCategory,
      byMonth,
      resolutionRate,
      resolved,
      avgUpvotes,
      totalUpvotes,
      totalComments,
      uniqueAuthors,
      topReporters,
      mostUpvoted,
    };
  }, [issues]);

  const maxCategoryCount = Math.max(...Object.values(stats.byCategory), 1);

  return (
    <div className="h-full overflow-y-auto bg-surface-base page-gradient">
      <div className="pt-20 px-8 pb-10 max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-500/20">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Analytics</h1>
            <p className="text-xs text-ink-muted/70 mt-0.5">
              Insights from {stats.total} issues
            </p>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Issues', value: stats.total, icon: Shield, gradient: 'from-blue-500 to-indigo-600', shadow: 'shadow-blue-500/20' },
            { label: 'Resolution Rate', value: `${stats.resolutionRate}%`, icon: CheckCircle2, gradient: 'from-emerald-500 to-teal-600', shadow: 'shadow-emerald-500/20' },
            { label: 'Active Citizens', value: stats.uniqueAuthors, icon: Users, gradient: 'from-cyan-500 to-blue-600', shadow: 'shadow-cyan-500/20' },
            { label: 'Avg Upvotes', value: stats.avgUpvotes, icon: ThumbsUp, gradient: 'from-rose-500 to-pink-600', shadow: 'shadow-rose-500/20' },
          ].map((metric, i) => (
            <motion.div
              key={metric.label}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.05 }}
              className={cn(
                'bg-gradient-to-br text-white rounded-2xl p-5 shadow-lg transition-shadow hover:shadow-xl',
                metric.gradient,
                metric.shadow
              )}
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-4 bg-white/20">
                <metric.icon className="w-4 h-4 text-white" />
              </div>
              <p className="text-[26px] leading-none font-semibold tracking-tight">{metric.value}</p>
              <p className="text-xs text-white/70 mt-2">{metric.label}</p>
            </motion.div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Status Breakdown */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="card-elevated p-6"
          >
            <h3 className="text-sm font-semibold text-ink-muted/80 mb-5">
              Status Breakdown
            </h3>
            <div className="space-y-3">
              {(['Reported', 'Validated', 'Hazard', 'Resolved'] as IssueStatus[]).map((status) => {
                const count = stats.byStatus[status] || 0;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={status}>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-sm font-medium text-ink">{status}</span>
                      <span className="text-xs tabular-nums text-ink-muted">{count} · {pct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-surface-low rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ delay: 0.3, duration: 0.6 }}
                        className={cn('h-full rounded-full', STATUS_COLORS[status])}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* Category Breakdown */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.25 }}
            className="card-elevated p-6"
          >
            <h3 className="text-sm font-semibold text-ink-muted/80 mb-5">
              By Category
            </h3>
            <div className="space-y-3">
              {Object.entries(stats.byCategory)
                .sort(([, a], [, b]) => b - a)
                .map(([category, count]) => (
                  <div key={category}>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-sm font-medium text-ink">{category}</span>
                      <span className="text-xs tabular-nums text-ink-muted">{count}</span>
                    </div>
                    <div className="w-full h-1.5 bg-surface-low rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(count / maxCategoryCount) * 100}%` }}
                        transition={{ delay: 0.3, duration: 0.6 }}
                        className="h-full rounded-full bg-accent-primary"
                      />
                    </div>
                  </div>
                ))}
            </div>
          </motion.div>

          {/* Top Reporters */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="card-elevated p-6"
          >
            <h3 className="text-sm font-semibold text-ink-muted/80 mb-5">
              Top Reporters
            </h3>
            {stats.topReporters.length === 0 ? (
              <p className="text-xs text-ink-muted/40 italic">No data yet</p>
            ) : (
              <div className="space-y-3">
                {stats.topReporters.map((reporter, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-surface-low flex items-center justify-center text-xs font-semibold text-ink-muted">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{reporter.name}</p>
                    </div>
                    <span className="text-xs font-medium text-accent-primary tabular-nums">{reporter.count} issues</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Most Upvoted */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.35 }}
            className="card-elevated p-6"
          >
            <h3 className="text-sm font-semibold text-ink-muted/80 mb-5">
              Most Upvoted Issues
            </h3>
            {stats.mostUpvoted.length === 0 ? (
              <p className="text-xs text-ink-muted/40 italic">No data yet</p>
            ) : (
              <div className="space-y-3">
                {stats.mostUpvoted.map((issue) => (
                  <div key={issue.id} className="flex items-center gap-3">
                    <div className="flex items-center gap-1 shrink-0">
                      <ThumbsUp className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-sm font-semibold text-ink w-7 text-right tabular-nums">{issue.upvotes}</span>
                    </div>
                    <p className="text-sm text-ink truncate flex-1">{issue.title}</p>
                    <span
                      className={cn(
                        'text-[10px] font-medium px-2 py-0.5 rounded-full text-white',
                        STATUS_COLORS[issue.status]
                      )}
                    >
                      {issue.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>

        {/* Community Engagement */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="card-elevated p-6"
        >
          <h3 className="text-sm font-semibold text-ink-muted/80 mb-5">
            Community Engagement
          </h3>
          <div className="grid grid-cols-3 gap-6 divide-x divide-ink/5">
            <div className="text-center px-2">
              <p className="text-[28px] leading-none font-semibold text-ink tracking-tight tabular-nums">{stats.totalUpvotes}</p>
              <p className="text-xs text-ink-muted/70 mt-2">Total Upvotes</p>
            </div>
            <div className="text-center px-2">
              <p className="text-[28px] leading-none font-semibold text-ink tracking-tight tabular-nums">{stats.totalComments}</p>
              <p className="text-xs text-ink-muted/70 mt-2">Total Comments</p>
            </div>
            <div className="text-center px-2">
              <p className="text-[28px] leading-none font-semibold text-ink tracking-tight tabular-nums">{stats.uniqueAuthors}</p>
              <p className="text-xs text-ink-muted/70 mt-2">Contributors</p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
