import React from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { motion } from 'motion/react';

export const Login: React.FC = () => {
  return (
    <div className="flex items-center justify-center h-screen bg-surface-base p-8">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="text-center max-w-md glass p-10 rounded-3xl shadow-2xl border border-white/40"
      >
        <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-8">
          <ShieldCheck className="w-10 h-10 text-blue-600" />
        </div>
        
        <h1 className="text-3xl font-black text-ink tracking-tighter mb-2 text-blue-600">Civic Connect</h1>
        <p className="text-ink-muted text-sm mb-10 font-medium">
          Join your community to report and resolve local issues.
        </p>

        <button 
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-3 bg-white border border-ink/10 py-4 rounded-xl font-bold text-ink hover:bg-slate-50 transition-all shadow-sm active:scale-95"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
          Sign in with Google
        </button>

        <p className="mt-8 text-[10px] text-ink-muted/40 uppercase tracking-widest font-bold">
          Powered by The Digital Ombudsman
        </p>
      </motion.div>
    </div>
  );
};
