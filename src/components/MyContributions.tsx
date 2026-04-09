import React, { useEffect, useState } from 'react';
import {
  UserCircle,
  CheckCircle2,
  Clock,
  ThumbsUp,
  Award,
  Edit3,
  Save,
  X,
  Trash2,
  MessageSquarePlus,
  Loader2,
  Sparkles,
  TrendingUp,
  Flame,
  Shield,
  AlertTriangle,
  MapPin,
  Eye,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';
import { Issue, IssueStatus, Comment } from '../types';
import {
  db,
  collection,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { useAuth } from '../context/AuthContext';

const STATUS_CONFIG: Record<IssueStatus, { color: string; bg: string; icon: React.ElementType }> = {
  Reported: { color: 'text-blue-600', bg: 'bg-blue-50 border-blue-100', icon: Shield },
  Validated: { color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100', icon: Shield },
  Resolved: { color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100', icon: CheckCircle2 },
  Hazard: { color: 'text-red-600', bg: 'bg-red-50 border-red-100', icon: AlertTriangle },
};

const STATUS_OPTIONS: IssueStatus[] = ['Reported', 'Validated', 'Resolved', 'Hazard'];

interface Badge {
  id: string;
  label: string;
  description: string;
  icon: React.ElementType;
  earned: boolean;
  color: string;
}

interface MyContributionsProps {
  onIssueClick?: (issue: Issue) => void;
  searchQuery?: string;
}

export const MyContributions: React.FC<MyContributionsProps> = ({ onIssueClick, searchQuery = '' }) => {
  const { user, profile } = useAuth();
  const [myIssues, setMyIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<IssueStatus>('Reported');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [updateText, setUpdateText] = useState<Record<string, string>>({});
  const [postingUpdate, setPostingUpdate] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'All' | IssueStatus>('All');

  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(
      collection(db, 'issues'),
      (snapshot) => {
        const list: Issue[] = [];
        snapshot.forEach((d) => {
          const data = { id: d.id, ...d.data() } as Issue;
          if (data.authorUid === user.uid) list.push(data);
        });
        list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setMyIssues(list);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'issues');
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [user]);

  const totalReported = myIssues.length;
  const resolvedCount = myIssues.filter((i) => i.status === 'Resolved').length;
  const activeCount = myIssues.filter((i) => i.status !== 'Resolved').length;
  const totalUpvotes = myIssues.reduce((sum, i) => sum + (i.upvotes || 0), 0);
  const resolutionRate = totalReported > 0 ? Math.round((resolvedCount / totalReported) * 100) : 0;
  const categoriesCovered = new Set(myIssues.map((i) => i.category)).size;

  const badges: Badge[] = [
    {
      id: 'first',
      label: 'First Report',
      description: 'Reported your first issue',
      icon: Sparkles,
      earned: totalReported >= 1,
      color: 'text-blue-600 bg-blue-50 border-blue-200',
    },
    {
      id: 'committed',
      label: 'Committed Citizen',
      description: 'Reported 5+ issues',
      icon: Shield,
      earned: totalReported >= 5,
      color: 'text-purple-600 bg-purple-50 border-purple-200',
    },
    {
      id: 'resolver',
      label: 'Problem Solver',
      description: 'Had 3+ issues resolved',
      icon: CheckCircle2,
      earned: resolvedCount >= 3,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    },
    {
      id: 'popular',
      label: 'Community Voice',
      description: 'Earned 25+ upvotes',
      icon: Flame,
      earned: totalUpvotes >= 25,
      color: 'text-orange-600 bg-orange-50 border-orange-200',
    },
    {
      id: 'versatile',
      label: 'Versatile Advocate',
      description: 'Reported across 3+ categories',
      icon: TrendingUp,
      earned: categoriesCovered >= 3,
      color: 'text-pink-600 bg-pink-50 border-pink-200',
    },
    {
      id: 'hero',
      label: 'Civic Hero',
      description: '10+ reports, 70%+ resolved',
      icon: Award,
      earned: totalReported >= 10 && resolutionRate >= 70,
      color: 'text-amber-600 bg-amber-50 border-amber-200',
    },
  ];

  const startEdit = (issue: Issue) => {
    setEditingId(issue.id);
    setEditTitle(issue.title);
    setEditDescription(issue.description);
    setEditStatus(issue.status);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditTitle('');
    setEditDescription('');
  };

  const saveEdit = async (issueId: string) => {
    if (!editTitle.trim()) return;
    setSavingId(issueId);
    try {
      await updateDoc(doc(db, 'issues', issueId), {
        title: editTitle.trim(),
        description: editDescription.trim(),
        status: editStatus,
      });
      setEditingId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `issues/${issueId}`);
    } finally {
      setSavingId(null);
    }
  };

  const markResolved = async (issueId: string) => {
    setSavingId(issueId);
    try {
      await updateDoc(doc(db, 'issues', issueId), { status: 'Resolved' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `issues/${issueId}`);
    } finally {
      setSavingId(null);
    }
  };

  const deleteIssue = async (issueId: string) => {
    if (!confirm('Delete this issue? This cannot be undone.')) return;
    setSavingId(issueId);
    try {
      await deleteDoc(doc(db, 'issues', issueId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `issues/${issueId}`);
    } finally {
      setSavingId(null);
    }
  };

  const postUpdate = async (issueId: string) => {
    const text = (updateText[issueId] || '').trim();
    if (!text || !user || !profile) return;
    setPostingUpdate(issueId);
    const comment: Comment = {
      id: `${Date.now()}`,
      author: profile.displayName || 'Citizen',
      authorUid: user.uid,
      text: `[Update] ${text}`,
      timestamp: new Date().toISOString(),
    };
    try {
      await updateDoc(doc(db, 'issues', issueId), {
        comments: arrayUnion(comment),
      });
      setUpdateText((s) => ({ ...s, [issueId]: '' }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `issues/${issueId}`);
    } finally {
      setPostingUpdate(null);
    }
  };

  const filtered = myIssues.filter((i) => {
    if (filterStatus !== 'All' && i.status !== filterStatus) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.location.address.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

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
      <div className="shrink-0 pt-20 px-8 pb-5 border-b border-indigo-100/50">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-500/20">
            <UserCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">My Contributions</h1>
            <p className="text-xs text-ink-muted/70 mt-0.5">
              Track and manage your reported issues
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-8 py-8 space-y-8 max-w-5xl mx-auto w-full">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { label: 'Reported', value: totalReported, gradient: 'from-slate-600 to-slate-700', shadow: 'shadow-slate-500/15' },
            { label: 'Active', value: activeCount, gradient: 'from-blue-500 to-indigo-600', shadow: 'shadow-blue-500/20' },
            { label: 'Resolved', value: resolvedCount, gradient: 'from-emerald-500 to-teal-600', shadow: 'shadow-emerald-500/20' },
            { label: 'Upvotes', value: totalUpvotes, gradient: 'from-amber-500 to-orange-600', shadow: 'shadow-amber-500/20' },
            { label: 'Civic Points', value: profile?.civicPoints || 0, gradient: 'from-violet-500 to-purple-600', shadow: 'shadow-violet-500/20' },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.05 }}
              className={cn(
                'bg-gradient-to-br text-white rounded-2xl px-5 py-4 shadow-lg transition-shadow hover:shadow-xl',
                stat.gradient,
                stat.shadow
              )}
            >
              <p className="text-[26px] leading-none font-semibold tracking-tight tabular-nums">{stat.value}</p>
              <p className="text-xs text-white/70 mt-2">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Resolution rate bar */}
        {totalReported > 0 && (
          <div className="card-elevated p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-ink-muted/80">
                Your Resolution Rate
              </p>
              <p className="text-sm font-semibold text-emerald-600 tabular-nums">{resolutionRate}%</p>
            </div>
            <div className="h-2 bg-surface-low rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${resolutionRate}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-emerald-400 via-teal-500 to-emerald-600 rounded-full"
              />
            </div>
          </div>
        )}

        {/* Badges */}
        <div>
          <h2 className="text-sm font-semibold text-ink-muted/80 mb-4">
            Achievements
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {badges.map((badge) => {
              const Icon = badge.icon;
              return (
                <div
                  key={badge.id}
                  className={cn(
                    'rounded-2xl p-4 border flex items-center gap-3 transition-all',
                    badge.earned
                      ? badge.color + ' shadow-sm'
                      : 'bg-white border-ink/5 opacity-40 grayscale'
                  )}
                  title={badge.description}
                >
                  <Icon className="w-6 h-6 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{badge.label}</p>
                    <p className="text-xs opacity-70 truncate mt-0.5">{badge.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Filters */}
        <div>
          <h2 className="text-sm font-semibold text-ink-muted/80 mb-4">
            My Issues <span className="text-ink-muted/50 font-normal">({filtered.length})</span>
          </h2>
          <div className="flex gap-2 flex-wrap mb-4">
            {(['All', ...STATUS_OPTIONS] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s as any)}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all',
                  filterStatus === s
                    ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white border-transparent shadow-sm shadow-indigo-500/20'
                    : 'bg-white text-ink-muted border-ink/10 hover:bg-surface-low'
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Issue list */}
        <div className="space-y-3 pb-6">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-ink-muted opacity-40">
              <UserCircle className="w-12 h-12 mb-3" />
              <p className="font-bold text-sm">No issues yet</p>
              <p className="text-xs mt-1">Start reporting to build your civic impact</p>
            </div>
          ) : (
            filtered.map((issue) => {
              const config = STATUS_CONFIG[issue.status];
              const StatusIcon = config.icon;
              const isEditing = editingId === issue.id;
              const isSaving = savingId === issue.id;

              return (
                <motion.div
                  key={issue.id}
                  layout
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="card-elevated p-5 transition-all"
                >
                  {!isEditing ? (
                    <>
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <h3 className="text-base font-semibold text-ink flex-1">{issue.title}</h3>
                        <span
                          className={cn(
                            'shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border',
                            config.bg,
                            config.color
                          )}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {issue.status}
                        </span>
                      </div>
                      <p className="text-sm text-ink-muted mb-3 leading-relaxed">{issue.description}</p>
                      <div className="flex items-center gap-4 text-xs text-ink-muted/60 mb-3 flex-wrap">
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

                      {/* Actions */}
                      <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-ink/5">
                        {onIssueClick && (
                          <button
                            onClick={() => onIssueClick(issue)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-indigo-600 hover:bg-indigo-50 transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            View
                          </button>
                        )}
                        <button
                          onClick={() => startEdit(issue)}
                          disabled={isSaving}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-ink-muted hover:bg-surface-low transition-colors"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                        {issue.status !== 'Resolved' && (
                          <button
                            onClick={() => markResolved(issue.id)}
                            disabled={isSaving}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-emerald-600 hover:bg-emerald-50 transition-colors"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Mark Resolved
                          </button>
                        )}
                        <button
                          onClick={() => deleteIssue(issue.id)}
                          disabled={isSaving}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-red-500 hover:bg-red-50 transition-colors ml-auto"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      </div>

                      {/* Post update */}
                      <div className="flex gap-2 mt-3">
                        <input
                          type="text"
                          value={updateText[issue.id] || ''}
                          onChange={(e) =>
                            setUpdateText((s) => ({ ...s, [issue.id]: e.target.value }))
                          }
                          onKeyDown={(e) => e.key === 'Enter' && postUpdate(issue.id)}
                          placeholder="Post an update on this issue..."
                          className="flex-1 bg-surface-low border-0 rounded-lg py-2 px-3 text-[11px] focus:ring-2 focus:ring-blue-500/20"
                        />
                        <button
                          onClick={() => postUpdate(issue.id)}
                          disabled={postingUpdate === issue.id || !(updateText[issue.id] || '').trim()}
                          className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-[10px] font-bold disabled:opacity-40 hover:bg-blue-700 transition-colors"
                        >
                          {postingUpdate === issue.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <MessageSquarePlus className="w-3 h-3" />
                          )}
                          Update
                        </button>
                      </div>

                      {/* Recent updates */}
                      {issue.comments && issue.comments.filter((c) => c.text.startsWith('[Update]')).length > 0 && (
                        <div className="mt-3 pt-3 border-t border-ink/5 space-y-1.5">
                          <p className="text-[9px] font-bold uppercase tracking-widest text-ink-muted/50">
                            Your Updates
                          </p>
                          {issue.comments
                            .filter((c) => c.text.startsWith('[Update]'))
                            .slice(-3)
                            .map((c) => (
                              <div key={c.id} className="text-[10px] text-ink-muted bg-surface-low rounded-lg px-2 py-1">
                                <span className="text-ink">{c.text.replace('[Update] ', '')}</span>
                                <span className="ml-2 opacity-50">
                                  {new Date(c.timestamp).toLocaleDateString()}
                                </span>
                              </div>
                            ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Issue title"
                        className="w-full bg-surface-low border-0 rounded-lg py-2 px-3 text-sm font-bold focus:ring-2 focus:ring-blue-500/20"
                      />
                      <textarea
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Description"
                        rows={3}
                        className="w-full bg-surface-low border-0 rounded-lg py-2 px-3 text-xs focus:ring-2 focus:ring-blue-500/20 resize-none"
                      />
                      <div className="flex flex-wrap gap-2">
                        {STATUS_OPTIONS.map((s) => (
                          <button
                            key={s}
                            onClick={() => setEditStatus(s)}
                            className={cn(
                              'px-3 py-1 rounded-full text-[10px] font-bold border transition-all',
                              editStatus === s
                                ? STATUS_CONFIG[s].bg + ' ' + STATUS_CONFIG[s].color + ' border-current'
                                : 'bg-white border-ink/10 text-ink-muted'
                            )}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={cancelEdit}
                          disabled={isSaving}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold text-ink-muted hover:bg-surface-low transition-colors"
                        >
                          <X className="w-3 h-3" />
                          Cancel
                        </button>
                        <button
                          onClick={() => saveEdit(issue.id)}
                          disabled={isSaving || !editTitle.trim()}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Save className="w-3 h-3" />
                          )}
                          Save
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
