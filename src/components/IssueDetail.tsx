import React, { useEffect, useState } from 'react';
import { X, ThumbsUp, MessageSquare, Share2, MapPin, Clock, User, Shield, CheckCircle2, AlertTriangle, Loader2, Camera, TrendingUp, Maximize2, Minimize2, ArrowUp, Flag, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Issue, Comment } from '../types';
import { cn } from '@/src/lib/utils';
import { db, doc, updateDoc, onSnapshot, handleFirestoreError, OperationType, arrayUnion, arrayRemove } from '../firebase';
import { useAuth } from '../context/AuthContext';

interface IssueDetailProps {
  issueId: string | null;
  onClose: () => void;
}

export const IssueDetail: React.FC<IssueDetailProps> = ({ issueId, onClose }) => {
  const { user, profile } = useAuth();
  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState(true);
  const [isVoting, setIsVoting] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [isMaximized, setIsMaximized] = useState(true);

  useEffect(() => {
    if (!issueId) return;

    setLoading(true);
    const unsubscribe = onSnapshot(doc(db, 'issues', issueId), (snapshot) => {
      if (snapshot.exists()) {
        setIssue({ id: snapshot.id, ...snapshot.data() } as Issue);
      } else {
        onClose();
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `issues/${issueId}`);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [issueId, onClose]);

  const hasUpvoted = issue?.upvotedBy?.includes(user?.uid || '');

  const handleUpvote = async () => {
    if (!issue || !user || isVoting) return;
    setIsVoting(true);
    try {
      if (hasUpvoted) {
        // Remove vote
        await updateDoc(doc(db, 'issues', issue.id), {
          upvotes: Math.max((issue.upvotes || 0) - 1, 0),
          upvotedBy: arrayRemove(user.uid)
        });
      } else {
        // Add vote
        await updateDoc(doc(db, 'issues', issue.id), {
          upvotes: (issue.upvotes || 0) + 1,
          upvotedBy: arrayUnion(user.uid)
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `issues/${issue.id}`);
    } finally {
      setIsVoting(false);
    }
  };

  const handleAddComment = async () => {
    if (!issue || !user || !profile || !commentText.trim() || isCommenting) return;
    setIsCommenting(true);
    try {
      const newComment: Comment = {
        id: Math.random().toString(36).substr(2, 9),
        author: profile.displayName || 'Anonymous',
        authorUid: user.uid,
        text: commentText.trim(),
        timestamp: new Date().toISOString()
      };

      await updateDoc(doc(db, 'issues', issue.id), {
        comments: arrayUnion(newComment)
      });
      setCommentText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `issues/${issue.id}`);
    } finally {
      setIsCommenting(false);
    }
  };

  const handleResolve = async () => {
    if (!issue || !user || profile?.role !== 'warden' || isResolving) return;
    setIsResolving(true);
    try {
      await updateDoc(doc(db, 'issues', issue.id), {
        status: 'Resolved',
        resolutionEvidence: `https://picsum.photos/seed/${Math.random()}/800/600`
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `issues/${issue.id}`);
    } finally {
      setIsResolving(false);
    }
  };

  const handleTakeResponsibility = async () => {
    if (!issue || !user || profile?.role !== 'warden') return;
    try {
      await updateDoc(doc(db, 'issues', issue.id), {
        status: 'Validated',
        warden: profile.displayName
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `issues/${issue.id}`);
    }
  };

  if (!issueId) return null;

  return (
    <AnimatePresence>
      {issueId && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/30 backdrop-blur-sm z-[60]"
          />
          <motion.section
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
            className={cn(
              "fixed inset-y-0 right-0 w-full z-[70] shadow-2xl flex flex-col border-l border-white/40 overflow-hidden",
              isMaximized ? "max-w-full" : "max-w-md",
              issue?.status === 'Resolved'
                ? "bg-gradient-to-br from-emerald-50 via-white to-emerald-50/40"
                : "bg-white"
            )}
            style={{ willChange: 'transform' }}
          >
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
              </div>
            ) : issue ? (
              <div className={cn("flex flex-1 overflow-hidden", isMaximized ? "flex-row" : "flex-col")}>
                {/* Image Section */}
                <div
                  className={cn(
                    "relative bg-surface-highest shrink-0",
                    isMaximized ? "w-1/2 h-full" : "h-64 w-full"
                  )}
                >
                  {issue.imageUrl ? (
                    <img src={issue.imageUrl} alt={issue.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-ink/5">
                      <Camera className="w-12 h-12 text-ink/10" />
                    </div>
                  )}
                  <div className="absolute top-4 right-4 flex gap-2">
                    <button
                      onClick={() => setIsMaximized(!isMaximized)}
                      className="bg-white/80 backdrop-blur-md p-2 rounded-full hover:bg-white transition-colors"
                      title={isMaximized ? 'Minimize' : 'Maximize'}
                    >
                      {isMaximized ? <Minimize2 className="w-4 h-4 text-ink" /> : <Maximize2 className="w-4 h-4 text-ink" />}
                    </button>
                    <button
                      onClick={onClose}
                      className="bg-white/80 backdrop-blur-md p-2 rounded-full hover:bg-white transition-colors"
                    >
                      <X className="w-4 h-4 text-ink" />
                    </button>
                  </div>
                  <div className="absolute bottom-4 left-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-medium tracking-widest uppercase shadow-lg flex items-center gap-1.5",
                      issue.status === 'Hazard' ? "bg-gradient-to-r from-red-500 to-rose-600 text-white" :
                      issue.status === 'Resolved' ? "bg-gradient-to-r from-emerald-500 to-teal-600 text-white" :
                      "bg-gradient-to-r from-indigo-500 to-purple-600 text-white"
                    )}>
                      {issue.status === 'Hazard' ? <AlertTriangle className="w-3 h-3" /> :
                       issue.status === 'Resolved' ? <CheckCircle2 className="w-3 h-3" /> :
                       <Shield className="w-3 h-3" />}
                      {issue.status}
                    </span>
                  </div>
                </div>

                {/* Content Section */}
                <div
                  className={cn("flex-1 overflow-y-auto p-6 space-y-8", isMaximized && "w-1/2")}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-medium tracking-widest uppercase text-indigo-500">#{issue.id.slice(0, 8)}</span>
                      <div className="flex items-center gap-1 text-ink-muted bg-surface-highest px-2 py-1 rounded">
                        <TrendingUp className="w-3 h-3" />
                        <span className="text-[10px] font-bold">+{issue.upvotes} Consensus</span>
                      </div>
                    </div>
                    <h1 className={cn(
                      "text-2xl font-bold tracking-tight leading-tight flex items-center gap-2 flex-wrap",
                      issue.status === 'Resolved' ? "text-emerald-700" : "text-ink"
                    )}>
                      {issue.status === 'Resolved' && (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500 shadow-md shadow-emerald-500/30 shrink-0">
                          <CheckCircle2 className="w-4 h-4 text-white" />
                        </span>
                      )}
                      <span className={cn(issue.status === 'Resolved' && "line-through decoration-emerald-400/60 decoration-2")}>
                        {issue.title}
                      </span>
                      {issue.status === 'Resolved' && (
                        <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-500 text-white px-2 py-0.5 rounded-full">
                          Resolved
                        </span>
                      )}
                    </h1>
                    <div className="flex items-center gap-2 text-ink-muted/70">
                      <MapPin className="w-3 h-3" />
                      <span className="text-xs font-medium">{issue.location.address}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-surface-highest flex items-center justify-center">
                        <User className="w-4 h-4 text-ink-muted" />
                      </div>
                      <div>
                        <p className="text-[9px] font-bold text-ink-muted uppercase tracking-tighter">Reported By</p>
                        <p className="text-xs font-bold text-ink">{issue.author}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-surface-highest flex items-center justify-center">
                        <Clock className="w-4 h-4 text-ink-muted" />
                      </div>
                      <div>
                        <p className="text-[9px] font-bold text-ink-muted uppercase tracking-tighter">Timestamp</p>
                        <p className="text-xs font-bold text-ink">{new Date(issue.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50">Issue Description</h3>
                    <p className="text-ink-muted text-sm leading-relaxed">
                      {issue.description}
                    </p>
                  </div>

                  {issue.status === 'Resolved' && issue.resolutionEvidence && (
                    <div className="space-y-2">
                      <h3 className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">Resolution Evidence</h3>
                      <div className="w-full aspect-video rounded-xl overflow-hidden border-2 border-emerald-100">
                        <img src={issue.resolutionEvidence} alt="Resolution" className="w-full h-full object-cover" />
                      </div>
                    </div>
                  )}

                  <div className="bg-surface-low p-6 rounded-xl space-y-4">
                    <div className="flex items-center justify-between text-[10px] font-bold text-ink-muted/60 uppercase tracking-widest px-1">
                      <span>Community Consensus</span>
                      <span>{80 + (issue.upvotes % 20)}% Confidence</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <motion.button
                        onClick={handleUpvote}
                        disabled={isVoting || issue.status === 'Resolved'}
                        whileTap={{ scale: 0.95 }}
                        className={cn(
                          "flex-1 flex flex-col items-center gap-1 py-3 px-4 border rounded-lg transition-all duration-200 group",
                          hasUpvoted
                            ? "border-indigo-500 bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
                            : "border-ink/5 hover:border-indigo-500 hover:text-indigo-500 bg-white/50 disabled:opacity-50"
                        )}
                      >
                        <motion.div animate={{ y: hasUpvoted ? -2 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
                          <ArrowUp className="w-4 h-4" />
                        </motion.div>
                        <span className="text-[9px] font-bold tracking-tight uppercase">{hasUpvoted ? 'Voted' : 'Confirm'}</span>
                      </motion.button>
                      <motion.div
                        key={issue.upvotes}
                        initial={{ scale: 1.3, opacity: 0.5 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                        className="text-xl font-black text-ink w-12 text-center"
                      >
                        {issue.upvotes}
                      </motion.div>
                      <button className="flex-1 flex flex-col items-center gap-1 py-3 px-4 border border-ink/5 rounded-lg hover:border-red-500 hover:text-red-500 transition-all group bg-white/50">
                        <Flag className="w-4 h-4 group-hover:scale-110 transition-transform" />
                        <span className="text-[9px] font-bold tracking-tight uppercase">Flag</span>
                      </button>
                    </div>
                  </div>

                  {/* Comments Section */}
                  <div className="space-y-4">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 flex items-center gap-2">
                      <MessageSquare className="w-3 h-3" />
                      Discussion ({issue.comments?.length || 0})
                    </h3>
                    
                    <div className="space-y-4">
                      {issue.comments?.map((comment) => (
                        <div key={comment.id} className="bg-surface-low p-3 rounded-xl space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-ink">{comment.author}</span>
                            <span className="text-[8px] text-ink-muted">{new Date(comment.timestamp).toLocaleDateString()}</span>
                          </div>
                          <p className="text-xs text-ink-muted leading-relaxed">{comment.text}</p>
                        </div>
                      ))}
                    </div>

                    <div className="relative">
                      <input 
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Add a comment..."
                        className="w-full bg-surface-low border-0 rounded-xl py-3 pl-4 pr-12 text-xs focus:ring-2 focus:ring-blue-500/20 transition-all"
                        onKeyPress={(e) => e.key === 'Enter' && handleAddComment()}
                      />
                      <button 
                        onClick={handleAddComment}
                        disabled={isCommenting || !commentText.trim()}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-blue-500 hover:bg-blue-50 rounded-lg transition-all disabled:opacity-30"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 pb-8">
                    {issue.status === 'Resolved' ? (
                      <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        <p className="text-xs font-bold text-emerald-700 uppercase tracking-tight">Issue Resolved successfully</p>
                      </div>
                    ) : issue.warden ? (
                      <div className="space-y-4">
                        <div className="flex items-center gap-3 bg-blue-50 p-4 rounded-xl border border-blue-100">
                          <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                            <Shield className="w-5 h-5 text-blue-500" />
                          </div>
                          <div>
                            <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">Assigned Warden</p>
                            <p className="text-sm font-black text-ink">{issue.warden}</p>
                          </div>
                        </div>
                        {profile?.role === 'warden' && (
                          <button 
                            onClick={handleResolve}
                            disabled={isResolving}
                            className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white py-4 rounded-xl font-semibold text-sm shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                          >
                            {isResolving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                            Mark as Resolved
                          </button>
                        )}
                      </div>
                    ) : (
                      profile?.role === 'warden' && (
                        <button
                          onClick={handleTakeResponsibility}
                          className="w-full bg-gradient-to-r from-indigo-600 to-purple-500 text-white py-4 rounded-xl font-semibold text-sm shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Take Responsibility for Fix
                        </button>
                      )
                    )}
                    <p className="text-center text-[10px] text-ink-muted/40 mt-3 font-medium uppercase tracking-widest">Resolving this earns 50 Civic Points</p>
                  </div>
                </div>
              </div>
            ) : null}
          </motion.section>
        </>
      )}
    </AnimatePresence>
  );
};
