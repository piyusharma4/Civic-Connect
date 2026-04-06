import React, { useState } from 'react';
import { X, Camera, MapPin, Send, ShieldCheck, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';
import { db, collection, addDoc, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';

interface ReportIssueProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReportIssue: React.FC<ReportIssueProps> = ({ isOpen, onClose }) => {
  const { user, profile } = useAuth();
  const categories = ['Roads', 'Sanitation', 'Lighting', 'Parks'];
  const [selectedCategory, setSelectedCategory] = useState('Lighting');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!user || !profile) return;
    if (!title || !description) {
      alert('Please fill in all fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const newIssue = {
        title,
        description,
        status: 'Reported',
        location: {
          lat: 28.5873 + (Math.random() - 0.5) * 0.01,
          lng: 77.0588 + (Math.random() - 0.5) * 0.01,
          address: 'Dwarka Sector 10, Block C'
        },
        category: selectedCategory,
        upvotes: 0,
        author: profile.displayName,
        authorUid: user.uid,
        timestamp: new Date().toISOString(),
        imageUrl: imageUrl || `https://picsum.photos/seed/${Math.random()}/800/600`,
        comments: []
      };

      await addDoc(collection(db, 'issues'), newIssue);
      onClose();
      // Reset form
      setTitle('');
      setDescription('');
      setImageUrl(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'issues');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImageUpload = () => {
    // Mock image upload
    const mockUrl = `https://picsum.photos/seed/${Math.random()}/800/600`;
    setImageUrl(mockUrl);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/20 backdrop-blur-sm z-[60]"
          />
          <motion.main 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 w-full max-w-lg z-[70] bg-white shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="p-6 border-b border-ink/5 flex items-center justify-between shrink-0">
              <h1 className="text-xl font-bold tracking-tight text-ink">Report New Issue</h1>
              <button 
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-ink/5 transition-colors"
              >
                <X className="w-5 h-5 text-ink-muted" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-3">Evidence & Documentation</label>
                <div 
                  onClick={handleImageUpload}
                  className="relative group cursor-pointer"
                >
                  <div className="w-full aspect-video rounded-xl border-2 border-dashed border-ink/10 bg-surface-low flex flex-col items-center justify-center overflow-hidden transition-all duration-300 group-hover:bg-surface-highest/30">
                    {imageUrl ? (
                      <img src={imageUrl} alt="Evidence" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <Camera className="w-8 h-8 text-ink-muted/30 mb-2" />
                        <span className="text-sm font-medium text-ink-muted/60">Upload Evidence</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="relative">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-1">Issue Subject</label>
                  <input 
                    type="text" 
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Title (Short & Clear)"
                    className="w-full bg-transparent border-0 border-b border-ink/10 py-2 focus:ring-0 focus:border-accent-primary transition-colors text-lg font-medium text-ink placeholder:text-ink/20"
                  />
                </div>
                <div className="relative">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-1">Detailed Observations</label>
                  <textarea 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Description"
                    rows={2}
                    className="w-full bg-transparent border-0 border-b border-ink/10 py-2 focus:ring-0 focus:border-accent-primary transition-colors text-ink-muted resize-none placeholder:text-ink/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-ink-muted/50 mb-3">Select Category</label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={cn(
                        "px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 border",
                        selectedCategory === cat 
                          ? "bg-accent-primary text-white border-accent-primary shadow-md shadow-accent-primary/20" 
                          : "border-ink/10 text-ink-muted hover:bg-surface-low"
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-surface-low rounded-xl p-4 flex gap-4 items-center">
                <div className="w-16 h-16 rounded-xl overflow-hidden relative flex-shrink-0 bg-surface-highest">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="pulse-ring" />
                  </div>
                </div>
                <div className="flex-1">
                  <div className="inline-flex items-center gap-1.5 bg-white px-2 py-0.5 rounded text-[8px] font-bold text-emerald-600 mb-1 border border-emerald-100 uppercase tracking-tighter">
                    <ShieldCheck className="w-3 h-3" />
                    Location Verified
                  </div>
                  <h4 className="text-xs font-bold text-ink">Sector 10, Block C</h4>
                  <p className="text-[10px] text-ink-muted leading-tight mt-0.5 opacity-60">
                    Geofence active. Incident tied to Zone Warden ID #4421.
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-ink/5 shrink-0">
              <button 
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-400 text-white py-4 rounded-xl font-bold text-base flex items-center justify-center gap-3 transition-all duration-300 hover:scale-[1.01] active:scale-[0.98] shadow-xl shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Submit Report'}
                {!isSubmitting && <Send className="w-5 h-5" />}
              </button>
              
              <p className="text-center text-[9px] text-ink-muted/40 mt-4 uppercase tracking-widest font-medium">
                Submitting as {profile?.displayName} • {new Date().toLocaleTimeString()}
              </p>
            </div>
          </motion.main>
        </>
      )}
    </AnimatePresence>
  );
};
