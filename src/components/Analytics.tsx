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
}

const STATUS_COLORS: Record<IssueStatus, string> = {
  Reported: 'bg-blue-500',
  Validated: 'bg-amber-500',
  Resolved: 'bg-emerald-500',
  Hazard: 'bg-red-500',
};

export const Analytics: React.FC<AnalyticsProps> = ({ issues }) => {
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
    <div className="h-full overflow-y-auto bg-surface-base">
      <div className="pt-20 px-6 pb-8 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink">Analytics</h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50">
              Insights from {stats.total} issues
            </p>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Issues', value: stats.total, icon: Shield, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Resolution Rate', value: `${stats.resolutionRate}%`, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
            { label: 'Active Citizens', value: stats.uniqueAuthors, icon: Users, color: 'text-violet-600', bg: 'bg-violet-50' },
            { label: 'Avg Upvotes', value: stats.avgUpvotes, icon: ThumbsUp, color: 'text-amber-600', bg: 'bg-amber-50' },
          ].map((metric, i) => (
            <motion.div
              key={metric.label}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.05 }}
              className="bg-white rounded-xl p-4 border border-ink/5"
            >
              <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center mb-3', metric.bg)}>
                <metric.icon className={cn('w-4 h-4', metric.color)} />
              </div>
              <p className="text-2xl font-black text-ink tracking-tighter">{metric.value}</p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mt-1">{metric.label}</p>
            </motion.div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Status Breakdown */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-xl p-5 border border-ink/5"
          >
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-4">
              Status Breakdown
            </h3>
            <div className="space-y-3">
              {(['Reported', 'Validated', 'Hazard', 'Resolved'] as IssueStatus[]).map((status) => {
                const count = stats.byStatus[status] || 0;
                const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                return (
                  <div key={status}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-bold text-ink">{status}</span>
                      <span className="text-[10px] font-bold text-ink-muted">{count} ({pct}%)</span>
                    </div>
                    <div className="w-full h-2 bg-surface-low rounded-full overflow-hidden">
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
            className="bg-white rounded-xl p-5 border border-ink/5"
          >
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-4">
              By Category
            </h3>
            <div className="space-y-3">
              {Object.entries(stats.byCategory)
                .sort(([, a], [, b]) => b - a)
                .map(([category, count]) => (
                  <div key={category}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs font-bold text-ink">{category}</span>
                      <span className="text-[10px] font-bold text-ink-muted">{count}</span>
                    </div>
                    <div className="w-full h-2 bg-surface-low rounded-full overflow-hidden">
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
            className="bg-white rounded-xl p-5 border border-ink/5"
          >
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-4">
              Top Reporters
            </h3>
            {stats.topReporters.length === 0 ? (
              <p className="text-xs text-ink-muted/40 italic">No data yet</p>
            ) : (
              <div className="space-y-3">
                {stats.topReporters.map((reporter, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-surface-low flex items-center justify-center text-[10px] font-black text-ink-muted">
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-ink truncate">{reporter.name}</p>
                    </div>
                    <span className="text-[10px] font-bold text-accent-primary">{reporter.count} issues</span>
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
            className="bg-white rounded-xl p-5 border border-ink/5"
          >
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-4">
              Most Upvoted Issues
            </h3>
            {stats.mostUpvoted.length === 0 ? (
              <p className="text-xs text-ink-muted/40 italic">No data yet</p>
            ) : (
              <div className="space-y-3">
                {stats.mostUpvoted.map((issue, i) => (
                  <div key={issue.id} className="flex items-center gap-3">
                    <div className="flex items-center gap-1 shrink-0">
                      <ThumbsUp className="w-3 h-3 text-amber-500" />
                      <span className="text-xs font-black text-ink w-6 text-right">{issue.upvotes}</span>
                    </div>
                    <p className="text-xs font-medium text-ink truncate flex-1">{issue.title}</p>
                    <span
                      className={cn(
                        'text-[8px] font-bold px-1.5 py-0.5 rounded-full',
                        STATUS_COLORS[issue.status],
                        'text-white'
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
          className="bg-white rounded-xl p-5 border border-ink/5"
        >
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-4">
            Community Engagement
          </h3>
          <div className="grid grid-cols-3 gap-6">
            <div className="text-center">
              <p className="text-2xl font-black text-ink tracking-tighter">{stats.totalUpvotes}</p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mt-1">Total Upvotes</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-black text-ink tracking-tighter">{stats.totalComments}</p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mt-1">Total Comments</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-black text-ink tracking-tighter">{stats.uniqueAuthors}</p>
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mt-1">Contributors</p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
