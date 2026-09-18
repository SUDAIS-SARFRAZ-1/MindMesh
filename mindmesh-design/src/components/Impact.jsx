import React from 'react';
import { TrendingUp, Clock, Zap } from 'lucide-react';

const Impact = () => {
  return (
    <section id="impact" className="py-24 bg-[#091E42] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center">
          
          {/* Stat 1 */}
          <div className="p-6 border border-blue-800/30 rounded-2xl bg-blue-900/20 backdrop-blur-sm hover:bg-blue-900/40 transition-colors">
            <div className="flex justify-center mb-4 text-brand-blue">
              <Clock size={40} className="text-blue-400" />
            </div>
            <div className="text-5xl font-bold mb-2 tracking-tight">80%</div>
            <div className="text-lg text-blue-200 font-medium">Reduction in Admin Time</div>
            <p className="text-sm text-blue-300/60 mt-3">
              Developers save ~4 hours per sprint by automating ticket creation.
            </p>
          </div>

          {/* Stat 2 */}
          <div className="p-6 border border-purple-800/30 rounded-2xl bg-purple-900/20 backdrop-blur-sm hover:bg-purple-900/40 transition-colors">
            <div className="flex justify-center mb-4">
              <Zap size={40} className="text-purple-400" />
            </div>
            <div className="text-5xl font-bold mb-2 tracking-tight">2.5x</div>
            <div className="text-lg text-purple-200 font-medium">Faster Sprint Planning</div>
            <p className="text-sm text-purple-300/60 mt-3">
              Meetings that took hours now take minutes with AI summarization.
            </p>
          </div>

          {/* Stat 3 */}
          <div className="p-6 border border-green-800/30 rounded-2xl bg-green-900/20 backdrop-blur-sm hover:bg-green-900/40 transition-colors">
            <div className="flex justify-center mb-4">
              <TrendingUp size={40} className="text-green-400" />
            </div>
            <div className="text-5xl font-bold mb-2 tracking-tight">99%</div>
            <div className="text-lg text-green-200 font-medium">Transcription Accuracy</div>
            <p className="text-sm text-green-300/60 mt-3">
              Powered by OpenAI Whisper for near-perfect technical terminology.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
};

export default Impact;