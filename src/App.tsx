import React, { useState, useEffect } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { MapView } from './components/MapView';
import { IssueDetail } from './components/IssueDetail';
import { ReportIssue } from './components/ReportIssue';
import { IssueLogs } from './components/IssueLogs';
import { Analytics } from './components/Analytics';
import { Login } from './components/Login';
import { Issue } from './types';
import { useAuth } from './context/AuthContext';
import { db, collection, onSnapshot } from './firebase';

export default function App() {
  const { user, loading, isAuthReady } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [isReporting, setIsReporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [allIssues, setAllIssues] = useState<Issue[]>([]);

  // Real-time issue stats from Firestore
  useEffect(() => {
    if (!user) return;
    const unsubscribe = onSnapshot(collection(db, 'issues'), (snapshot) => {
      const issues: Issue[] = [];
      snapshot.forEach((doc) => {
        issues.push({ id: doc.id, ...doc.data() } as Issue);
      });
      setAllIssues(issues);
    });
    return () => unsubscribe();
  }, [user]);

  const totalIssues = allIssues.length;
  const activeIssues = allIssues.filter((i) => i.status !== 'Resolved').length;
  const resolvedIssues = allIssues.filter((i) => i.status === 'Resolved').length;
  const resolutionRate = totalIssues > 0 ? Math.round((resolvedIssues / totalIssues) * 100) : 0;
  const uniqueAuthors = new Set(allIssues.map((i) => i.authorUid)).size;

  // Handle search: if user searches from TopBar on dashboard/map, switch to issues tab
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query.trim() && (activeTab === 'dashboard' || activeTab === 'map')) {
      setActiveTab('issues');
    }
  };

  if (loading || !isAuthReady) {
    return (
      <div className="flex items-center justify-center h-screen bg-surface-base">
        <Loader2 className="w-10 h-10 text-accent-primary animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-surface-base">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 md:ml-64 relative h-full w-full overflow-hidden">
        <TopBar searchQuery={searchQuery} onSearch={handleSearch} />

        <div className="absolute inset-0 z-0">
          {(activeTab === 'map' || activeTab === 'dashboard') ? (
            <MapView onIssueClick={(issue) => setSelectedIssueId(issue.id)} />
          ) : activeTab === 'issues' ? (
            <IssueLogs onIssueClick={(issue) => setSelectedIssueId(issue.id)} />
          ) : activeTab === 'analytics' ? (
            <Analytics issues={allIssues} />
          ) : null}
        </div>

        {/* Dashboard Overlays */}
        {activeTab === 'dashboard' && (
          <div className="absolute top-24 left-6 right-6 z-10 pointer-events-none">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl">
              <motion.div
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="glass p-4 rounded-2xl shadow-lg pointer-events-auto"
              >
                <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-1">Resolution Rate</h3>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-black text-ink tracking-tighter">{resolutionRate}%</span>
                  <span className="text-[10px] text-emerald-500 font-bold mb-1.5">{resolvedIssues} resolved</span>
                </div>
              </motion.div>

              <motion.div
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="glass p-4 rounded-2xl shadow-lg pointer-events-auto"
              >
                <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-1">Total Issues</h3>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-black text-ink tracking-tighter">{totalIssues}</span>
                  <span className="text-[10px] text-accent-primary font-bold mb-1.5">{activeIssues} active</span>
                </div>
              </motion.div>

              <motion.div
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="glass p-4 rounded-2xl shadow-lg pointer-events-auto hidden md:block"
              >
                <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-1">Active Citizens</h3>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-black text-ink tracking-tighter">{uniqueAuthors}</span>
                  <span className="text-[10px] text-accent-secondary font-bold mb-1.5">Contributors</span>
                </div>
              </motion.div>
            </div>
          </div>
        )}

        {/* Bottom Actions Overlay */}
        <div className="absolute bottom-10 left-6 right-10 z-50 flex justify-between items-end pointer-events-none">
          {/* Stats Cards (Map View Only) */}
          {activeTab === 'map' && (
            <div className="pointer-events-auto hidden lg:grid grid-cols-2 gap-4">
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="glass p-5 rounded-xl shadow-sm w-48"
              >
                <p className="text-[10px] font-bold text-ink-muted/50 uppercase tracking-widest mb-1">Active Issues</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-ink tracking-tighter">{activeIssues}</span>
                  <span className="text-[10px] text-emerald-600 font-bold">on map</span>
                </div>
              </motion.div>

              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="glass p-5 rounded-xl shadow-sm w-48 mt-8"
              >
                <p className="text-[10px] font-bold text-ink-muted/50 uppercase tracking-widest mb-1">Resolved</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-black text-ink tracking-tighter">{resolvedIssues}</span>
                  <span className="text-[10px] text-accent-primary font-bold">{resolutionRate}% rate</span>
                </div>
              </motion.div>
            </div>
          )}

          {/* Floating Action Button */}
          {(activeTab === 'dashboard' || activeTab === 'map') && (
            <button
              onClick={() => setIsReporting(true)}
              className="pointer-events-auto bg-gradient-to-r from-blue-600 to-blue-400 w-14 h-14 rounded-full flex items-center justify-center text-white shadow-xl shadow-blue-500/20 transition-all duration-300 hover:scale-110 active:scale-90"
            >
              <Plus className="w-8 h-8" />
            </button>
          )}
        </div>

        {/* Overlays */}
        <IssueDetail
          issueId={selectedIssueId}
          onClose={() => setSelectedIssueId(null)}
        />

        <ReportIssue
          isOpen={isReporting}
          onClose={() => setIsReporting(false)}
        />
      </main>
    </div>
  );
}
