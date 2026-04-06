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
  User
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
  ];

  return (
    <aside className="hidden md:flex flex-col h-full w-64 fixed left-0 top-0 z-40 bg-surface-low py-8 px-4 border-r border-ink/5 shadow-2xl">
      <div className="mb-10 px-2">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-blue-600 font-black text-xl tracking-tighter">Civic Connect</h1>
        </div>
        <p className="text-ink-muted text-[10px] font-bold uppercase tracking-widest opacity-40 ml-1">Your City, Simplified</p>
      </div>

      <nav className="flex-1 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 ease-out text-sm font-bold",
              activeTab === item.id 
                ? "text-blue-600 bg-white shadow-md shadow-blue-500/5" 
                : "text-ink-muted hover:bg-white/50"
            )}
          >
            <item.icon className={cn("w-4 h-4", activeTab === item.id ? "text-blue-600" : "text-ink-muted opacity-60")} />
            <span>{item.label}</span>
            {activeTab === item.id && <div className="ml-auto w-1 h-4 bg-blue-600 rounded-full" />}
          </button>
        ))}
      </nav>

      <div className="mt-auto pt-6 border-t border-ink/5">
        <div 
          className="flex items-center gap-3 px-3 mb-6 group cursor-pointer hover:bg-white/50 p-2 rounded-xl transition-colors"
          onClick={() => alert('Profile view coming soon!')}
        >
          <div className="w-10 h-10 rounded-full bg-surface-highest overflow-hidden border-2 border-white shadow-sm group-hover:border-blue-600 transition-colors">
            {profile?.photoURL ? (
              <img 
                src={profile.photoURL} 
                alt="User" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-surface-highest">
                <User className="w-5 h-5 text-ink-muted opacity-40" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-black text-xs uppercase tracking-tight text-ink truncate">{profile?.displayName || 'Citizen'}</p>
            <p className="text-[10px] text-blue-600 font-black uppercase tracking-tighter">{profile?.civicPoints || 0} Points</p>
          </div>
        </div>

        <div className="space-y-1">
          <button 
            onClick={() => alert('Settings coming soon!')}
            className="w-full flex items-center gap-3 px-3 py-2 text-ink-muted hover:text-ink transition-colors text-xs font-bold uppercase tracking-widest opacity-60 hover:opacity-100"
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </button>
          <button 
            onClick={() => alert('Support coming soon!')}
            className="w-full flex items-center gap-3 px-3 py-2 text-ink-muted hover:text-ink transition-colors text-xs font-bold uppercase tracking-widest opacity-60 hover:opacity-100"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Support</span>
          </button>
          <div className="h-[1px] bg-ink/5 my-2 mx-3" />
          <button 
            onClick={logOut}
            className="w-full flex items-center gap-3 px-3 py-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors text-xs font-bold uppercase tracking-widest"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
