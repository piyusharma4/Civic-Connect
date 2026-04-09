import React from 'react';
import {
  LayoutDashboard,
  Map as MapIcon,
  ClipboardList,
  BarChart3,
  Settings,
  HelpCircle,
  LogOut,
  ShieldCheck,
  User,
  UserCircle
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { logOut } from '../firebase';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const { profile } = useAuth();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'map', label: 'Map View', icon: MapIcon },
    { id: 'issues', label: 'Issue Logs', icon: ClipboardList },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'contributions', label: 'My Contributions', icon: UserCircle },
  ];

  return (
    <aside className="hidden md:flex flex-col h-full w-64 fixed left-0 top-0 z-40 sidebar-gradient py-8 px-4 shadow-2xl shadow-indigo-950/30">
      {/* Decorative accent line */}
      <div className="absolute top-0 right-0 w-[1px] h-full bg-gradient-to-b from-indigo-500/20 via-purple-500/10 to-transparent" />

      <div className="mb-10 px-2">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-white font-bold text-xl tracking-tight">Civic Connect</h1>
        </div>
        <p className="text-indigo-300/50 text-[10px] font-medium uppercase tracking-widest ml-1 mt-1">Your City, Simplified</p>
      </div>

      <nav className="flex-1 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 ease-out text-sm font-medium",
              activeTab === item.id
                ? "text-white bg-white/10 shadow-lg shadow-indigo-500/10 backdrop-blur-sm border border-white/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
            )}
          >
            <item.icon className={cn("w-4 h-4", activeTab === item.id ? "text-indigo-400" : "text-slate-500")} />
            <span>{item.label}</span>
            {activeTab === item.id && (
              <div className="ml-auto w-1.5 h-1.5 bg-indigo-400 rounded-full shadow-sm shadow-indigo-400/50" />
            )}
          </button>
        ))}
      </nav>

      <div className="mt-auto pt-6 border-t border-white/5">
        <div
          className="flex items-center gap-3 px-3 mb-6 group cursor-pointer hover:bg-white/5 p-2 rounded-xl transition-colors"
          onClick={() => alert('Profile view coming soon!')}
        >
          <div className="w-10 h-10 rounded-full bg-white/10 overflow-hidden border-2 border-white/10 shadow-sm group-hover:border-indigo-400/40 transition-colors">
            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt="User"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <User className="w-5 h-5 text-slate-500" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-xs text-white/90 truncate">{profile?.displayName || 'Citizen'}</p>
            <p className="text-[10px] text-indigo-400 font-medium">{profile?.civicPoints || 0} Points</p>
          </div>
        </div>

        <div className="space-y-0.5">
          <button
            onClick={() => alert('Settings coming soon!')}
            className="w-full flex items-center gap-3 px-3 py-2 text-slate-500 hover:text-slate-300 transition-colors text-xs font-medium rounded-lg hover:bg-white/5"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
          <button
            onClick={() => alert('Support coming soon!')}
            className="w-full flex items-center gap-3 px-3 py-2 text-slate-500 hover:text-slate-300 transition-colors text-xs font-medium rounded-lg hover:bg-white/5"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Support</span>
          </button>
          <div className="h-[1px] bg-white/5 my-2 mx-3" />
          <button
            onClick={logOut}
            className="w-full flex items-center gap-3 px-3 py-2 text-red-400/80 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors text-xs font-medium"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
