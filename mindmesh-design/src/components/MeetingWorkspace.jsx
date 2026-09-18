import React, { useState } from 'react'; // 1. Import useState
import { Play, Pause, Download, CheckCircle, Clock, FileText, ChevronRight, Mic, Plus } from 'lucide-react'; // Added Plus
import Sidebar from './Sidebar';
import ActiveRecordingModal from './ActiveRecordingModal'; // 2. Import Modal

const MeetingWorkspace = ({ onNavigate }) => {
  // 3. State for Recording Modal
  const [isRecording, setIsRecording] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F4F5F7]">
      <Sidebar activePage="meetings" onNavigate={onNavigate} />
      
      <div className="flex-1 ml-64 flex flex-col h-screen overflow-hidden">
        
        {/* --- HEADER --- */}
        <header className="h-16 bg-white border-b border-neutral-200 flex justify-between items-center px-6 shrink-0">
          <div>
            <h1 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
              <Mic size={18} className="text-brand-purple" />
              Sprint Planning - Week 4
            </h1>
            <p className="text-xs text-neutral-500">Recorded Oct 24, 2025 • 42 mins</p>
          </div>
          <div className="flex gap-3">
            
            {/* NEW BUTTON: Record New Meeting */}
            <button 
              onClick={() => setIsRecording(true)}
              className="flex items-center gap-2 px-3 py-2 bg-red-50 text-red-600 border border-red-100 rounded-md text-xs font-bold hover:bg-red-100 transition-colors"
            >
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              Record New
            </button>
            {/* ------------------------------- */}

            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold border border-green-200 flex items-center gap-1">
              <CheckCircle size={12} /> Processed
            </span>
            <button className="px-4 py-2 bg-white border border-neutral-200 text-neutral-700 text-sm font-medium rounded hover:bg-neutral-50">
              Export
            </button>
          </div>
        </header>

        {/* --- MAIN SPLIT CONTENT (Unchanged) --- */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* LEFT PANEL: Transcript & Audio (60% Width) */}
          <div className="flex-1 bg-white border-r border-neutral-200 flex flex-col">
            
            {/* Audio Visualizer Area */}
            <div className="h-48 bg-neutral-900 p-6 flex flex-col justify-end relative overflow-hidden">
              {/* Fake Waveform Lines */}
              <div className="flex items-end gap-1 h-24 mb-4 opacity-80">
                {[40, 60, 30, 80, 50, 90, 30, 40, 70, 50, 60, 80, 45, 30, 60, 40, 70, 50, 90, 30].map((h, i) => (
                   <div key={i} style={{ height: `${h}%` }} className="w-3 bg-brand-purple/80 rounded-t-sm"></div>
                ))}
                {[...Array(15)].map((_, i) => (
                   <div key={i+20} className="w-3 bg-neutral-700/50 rounded-t-sm h-4"></div>
                ))}
              </div>
              
              {/* Player Controls */}
              <div className="flex items-center gap-4 text-white z-10">
                <button className="h-10 w-10 bg-brand-blue rounded-full flex items-center justify-center hover:bg-brand-darkBlue transition-colors">
                  <Play size={20} fill="white" className="ml-1" />
                </button>
                <div className="flex-1 h-1 bg-neutral-700 rounded-full overflow-hidden">
                  <div className="w-1/3 h-full bg-brand-blue"></div>
                </div>
                <span className="text-xs font-mono text-neutral-400">12:34 / 42:00</span>
              </div>
            </div>

            {/* Transcript Area */}
            <div className="flex-1 overflow-y-auto p-8 space-y-6">
              {/* Speaker 1 */}
              <div className="flex gap-4">
                <div className="h-8 w-8 rounded-full bg-blue-100 text-brand-blue flex items-center justify-center text-xs font-bold shrink-0">SM</div>
                <div>
                  <p className="text-xs font-bold text-neutral-500 mb-1">Sudais • 12:30</p>
                  <p className="text-neutral-800 leading-relaxed">
                    Okay, so for the next sprint, we really need to focus on the authentication module. 
                    <span className="bg-yellow-100 px-1 rounded">Users should be able to log in with Google.</span>
                  </p>
                </div>
              </div>

              {/* Speaker 2 */}
              <div className="flex gap-4">
                <div className="h-8 w-8 rounded-full bg-purple-100 text-brand-purple flex items-center justify-center text-xs font-bold shrink-0">AI</div>
                <div>
                  <p className="text-xs font-bold text-neutral-500 mb-1">Hanzala • 12:32</p>
                  <p className="text-neutral-800 leading-relaxed">
                    Agreed. Also, the dashboard loading time is too slow. 
                    <span className="bg-red-50 px-1 rounded">We need to optimize the database queries for the Analytics chart.</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: AI Extracted Intelligence (40% Width) */}
          <div className="w-96 bg-neutral-50 flex flex-col border-l border-neutral-200">
            <div className="p-4 border-b border-neutral-200 bg-white">
              <h2 className="font-bold text-neutral-900 flex items-center gap-2">
                <FileText size={16} className="text-brand-blue" />
                Extracted Requirements
              </h2>
            </div>
            
            <div className="p-4 space-y-4 overflow-y-auto">
              
              {/* AI Insight Card 1 */}
              <div className="bg-white p-4 rounded-lg border border-neutral-200 shadow-sm border-l-4 border-l-brand-blue group hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-2">
                   <span className="text-xs font-bold text-brand-blue bg-blue-50 px-2 py-0.5 rounded">FEATURE</span>
                   <button className="text-neutral-400 hover:text-green-600"><CheckCircle size={16} /></button>
                </div>
                <p className="text-sm font-medium text-neutral-800 mb-2">Google OAuth Integration</p>
                <p className="text-xs text-neutral-500 mb-3">"Users should be able to log in with Google"</p>
                <div className="flex items-center gap-2 text-xs text-neutral-400 border-t border-neutral-100 pt-2">
                   <Clock size={12} /> <span>Est: 3 Story Points</span>
                </div>
              </div>

              {/* AI Insight Card 2 */}
              <div className="bg-white p-4 rounded-lg border border-neutral-200 shadow-sm border-l-4 border-l-red-500 group hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-2">
                   <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">BUG FIX</span>
                   <button className="text-neutral-400 hover:text-green-600"><CheckCircle size={16} /></button>
                </div>
                <p className="text-sm font-medium text-neutral-800 mb-2">Optimize Analytics Queries</p>
                <p className="text-xs text-neutral-500 mb-3">"Dashboard loading time is too slow"</p>
                <div className="flex items-center gap-2 text-xs text-neutral-400 border-t border-neutral-100 pt-2">
                   <Clock size={12} /> <span>Est: 5 Story Points</span>
                </div>
              </div>

              <div className="pt-4 text-center">
                <button className="text-sm text-brand-purple font-medium hover:underline flex items-center justify-center gap-1">
                  View All 12 Items <ChevronRight size={14} />
                </button>
              </div>

            </div>

            {/* AI Action Button */}
            <div className="p-4 mt-auto border-t border-neutral-200 bg-white">
              <button 
                className="w-full py-3 bg-brand-purple hover:bg-purple-700 text-white font-bold rounded-lg shadow-lg flex items-center justify-center gap-2 transition-all"
              >
                Send to Planning Agent
                <ChevronRight size={16} />
              </button>
            </div>

          </div>

        </div>
        
        {/* 4. Render Active Recording Modal */}
        {isRecording && (
          <ActiveRecordingModal onClose={() => setIsRecording(false)} />
        )}

      </div>
    </div>
  );
};

export default MeetingWorkspace;