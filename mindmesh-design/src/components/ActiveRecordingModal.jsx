import React from 'react';
import { Square, Pause, Mic, X } from 'lucide-react';

const ActiveRecordingModal = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-neutral-900/90 backdrop-blur-sm animate-fade-in">
      
      {/* Recording Container */}
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col relative">
        
        {/* --- VISUALIZER SECTION (Dark Header) --- */}
        {/* Increased height to h-auto with padding to prevent overlapping */}
        <div className="w-full bg-neutral-900 flex flex-col items-center p-8 relative">
          
          {/* 1. Close Button (Now clearly visible) */}
          <button 
            onClick={onClose} 
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white/70 hover:text-white transition-all z-20"
          >
            <X size={20} />
          </button>

          {/* 2. Status Pill */}
          <div className="flex items-center gap-2 px-3 py-1 bg-red-500/20 border border-red-500/30 rounded-full animate-pulse mb-8">
            <div className="w-2 h-2 bg-red-500 rounded-full"></div>
            <span className="text-xs font-bold text-red-400 uppercase tracking-widest">Recording</span>
          </div>

          {/* 3. The Waveform Animation (Centered with fixed height) */}
          <div className="flex items-center gap-1 h-16 mb-8">
            {[...Array(20)].map((_, i) => {
              // Generate random heights
              const height = Math.floor(Math.random() * (100 - 30 + 1)) + 30;
              return (
                <div 
                  key={i} 
                  className="w-2 bg-brand-blue rounded-full animate-music-bar"
                  style={{ 
                    height: `${height}%`,
                    animationDelay: `${i * 0.1}s`,
                    opacity: 0.9 
                  }}
                ></div>
              );
            })}
          </div>

          {/* 4. Timer & Context */}
          <div className="text-center z-10">
            <h1 className="text-6xl font-mono font-bold text-white tracking-wider tabular-nums leading-none">
              00:42
            </h1>
            <p className="text-neutral-400 text-sm mt-3 font-medium">Sprint Planning - Week 5</p>
          </div>

          {/* Background Glow Effect */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-brand-blue/20 blur-[50px] rounded-full pointer-events-none"></div>

        </div>

        {/* --- CONTROLS SECTION (White Bottom) --- */}
        <div className="w-full p-8 bg-white flex flex-col items-center gap-6">
          
          <div className="flex items-center gap-8">
            {/* Pause Button */}
            <button className="h-14 w-14 rounded-full border-2 border-neutral-200 flex items-center justify-center text-neutral-600 hover:bg-neutral-50 hover:border-neutral-300 transition-all hover:scale-105">
              <Pause size={24} fill="currentColor" />
            </button>

            {/* Stop / Finish Button (Primary Action) */}
            <button 
              onClick={onClose} // In a real app, this would trigger the upload
              className="h-20 w-20 rounded-full bg-red-500 hover:bg-red-600 shadow-xl shadow-red-500/30 flex items-center justify-center text-white transition-all transform hover:scale-110 active:scale-95"
            >
              <Square size={32} fill="white" />
            </button>

             {/* Mute Button */}
             <button className="h-14 w-14 rounded-full border-2 border-neutral-200 flex items-center justify-center text-neutral-600 hover:bg-neutral-50 hover:border-neutral-300 transition-all hover:scale-105">
              <Mic size={24} />
            </button>
          </div>

          <p className="text-xs text-neutral-400 font-medium tracking-wide">
            AI Agent is listening for action items...
          </p>

        </div>

      </div>
    </div>
  );
};

export default ActiveRecordingModal;