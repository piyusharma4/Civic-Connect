import React from 'react';
import { Search, SlidersHorizontal, Bell, ChevronDown, Award, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface TopBarProps {
  searchQuery?: string;
  onSearch?: (query: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ searchQuery = '', onSearch }) => {
  const { profile } = useAuth();

  return (
    <header className="fixed top-6 left-6 md:left-[calc(16rem+1.5rem)] right-6 z-50 pointer-events-none">
      <div className="flex justify-between items-center w-full">
        <div className="pointer-events-auto flex items-center glass px-4 py-2.5 rounded-xl shadow-sm w-full max-w-md">
          <Search className="w-4 h-4 text-ink-muted opacity-40 mr-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearch?.(e.target.value)}
            placeholder="Search issues..."
            className="bg-transparent border-none focus:ring-0 text-sm w-full placeholder:text-ink-muted/40 text-ink"
          />
          {searchQuery && (
            <button onClick={() => onSearch?.('')} className="ml-2 hover:text-blue-600 transition-colors">
              <X className="w-4 h-4 text-ink-muted opacity-60" />
            </button>
          )}
          <button className="ml-2 hover:text-blue-600 transition-colors">
            <SlidersHorizontal className="w-4 h-4 text-ink-muted opacity-40" />
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-2 glass px-3 py-1.5 rounded-full shadow-sm border border-white/40">
            <Award className="w-4 h-4 text-blue-500" />
            <span className="text-[10px] font-black text-ink uppercase tracking-tighter">{profile?.civicPoints || 0} Points</span>
          </div>

          <button 
            onClick={() => alert('Notifications coming soon!')}
            className="glass p-2.5 rounded-xl shadow-sm hover:bg-white transition-colors"
          >
            <Bell className="w-4 h-4 text-ink-muted opacity-60" />
          </button>
          
          <button 
            onClick={() => alert('Profile settings coming soon!')}
            className="glass flex items-center gap-2 p-1.5 pr-3 rounded-full shadow-sm hover:bg-white transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-blue-50 flex items-center justify-center overflow-hidden border border-white/40">
              {profile?.photoURL ? (
                <img 
                  src={profile.photoURL} 
                  alt="Avatar" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <User className="w-4 h-4 text-ink-muted opacity-40" />
              )}
            </div>
            <div className="hidden sm:block text-left mr-1">
              <p className="text-[10px] font-black text-ink leading-none">{profile?.displayName || 'Citizen'}</p>
              <p className="text-[8px] font-bold text-ink-muted uppercase tracking-widest opacity-40">{profile?.role || 'Citizen'}</p>
            </div>
            <ChevronDown className="w-3 h-3 text-ink-muted opacity-40" />
          </button>
        </div>
      </div>
    </header>
  );
};
