import React from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { motion } from 'motion/react';

export const Login: React.FC = () => {
  return (
    <div className="relative flex items-center justify-center h-screen overflow-hidden">
      {/* Gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950" />
      {/* Mesh overlay blobs */}
      <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] rounded-full bg-indigo-600/20 blur-[120px]" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-600/15 blur-[120px]" />
      <div className="absolute top-[30%] right-[20%] w-[30%] h-[30%] rounded-full bg-blue-500/10 blur-[100px]" />

      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative text-center max-w-md w-full mx-6 bg-white/[0.07] backdrop-blur-2xl p-10 rounded-3xl shadow-2xl shadow-black/20 border border-white/10"
      >
        <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-xl shadow-indigo-500/30 rotate-3">
          <ShieldCheck className="w-10 h-10 text-white -rotate-3" />
        </div>

        <h1 className="text-3xl font-bold text-white tracking-tight mb-2">Civic Connect</h1>
        <p className="text-indigo-200/60 text-sm mb-10 font-medium">
          Join your community to report and resolve local issues.
        </p>

        <button
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-3 bg-white py-4 rounded-xl font-semibold text-slate-800 hover:bg-slate-50 transition-all shadow-lg shadow-black/10 active:scale-[0.98]"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
          Sign in with Google
        </button>

        <p className="mt-8 text-[10px] text-white/20 uppercase tracking-widest font-medium">
          Powered by The Digital Ombudsman
        </p>
      </motion.div>
    </div>
  );
};
