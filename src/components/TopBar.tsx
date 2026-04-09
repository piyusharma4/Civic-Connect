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
        <div className="pointer-events-auto flex items-center glass-tinted px-4 py-2.5 rounded-2xl w-full max-w-md">
          <Search className="w-4 h-4 text-indigo-400/60 mr-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearch?.(e.target.value)}
            placeholder="Search issues..."
            className="bg-transparent border-none focus:ring-0 text-sm w-full placeholder:text-ink-muted/40 text-ink"
          />
          {searchQuery && (
            <button onClick={() => onSearch?.('')} className="ml-2 hover:text-indigo-600 transition-colors">
              <X className="w-4 h-4 text-ink-muted opacity-60" />
            </button>
          )}
          <button className="ml-2 hover:text-indigo-600 transition-colors">
            <SlidersHorizontal className="w-4 h-4 text-ink-muted opacity-40" />
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-500 px-3.5 py-1.5 rounded-full shadow-md shadow-indigo-500/20">
            <Award className="w-4 h-4 text-white/90" />
            <span className="text-xs font-semibold text-white">{profile?.civicPoints || 0} Points</span>
          </div>

          <button
            onClick={() => alert('Notifications coming soon!')}
            className="glass-tinted p-2.5 rounded-xl hover:bg-white/80 transition-colors"
          >
            <Bell className="w-4 h-4 text-ink-muted opacity-60" />
          </button>

          <button
            onClick={() => alert('Profile settings coming soon!')}
            className="glass-tinted flex items-center gap-2 p-1.5 pr-3 rounded-full hover:bg-white/80 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center overflow-hidden border border-white/60">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <User className="w-4 h-4 text-indigo-400" />
              )}
            </div>
            <div className="hidden sm:block text-left mr-1">
              <p className="text-xs font-semibold text-ink leading-none">{profile?.displayName || 'Citizen'}</p>
              <p className="text-[10px] text-ink-muted/50 mt-0.5">{profile?.role || 'Citizen'}</p>
            </div>
            <ChevronDown className="w-3 h-3 text-ink-muted opacity-40" />
          </button>
        </div>
      </div>
    </header>
  );
};
