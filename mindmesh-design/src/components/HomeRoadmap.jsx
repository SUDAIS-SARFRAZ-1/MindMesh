import React from 'react';

const HomeRoadmap = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-4">
          <button onClick={() => onNavigate('home-overview')} className="text-gray-500 hover:text-indigo-600 font-medium flex items-center gap-1 text-sm">
            ← Back
          </button>
          <div className="h-6 w-px bg-gray-300"></div>
          <h1 className="text-xl font-bold text-gray-800">Project Roadmap (Gantt)</h1>
        </div>
        <div className="flex gap-2">
          <button className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 rounded text-sm font-medium hover:bg-gray-50">Weeks</button>
          <button className="px-3 py-1.5 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded text-sm font-medium">Months</button>
        </div>
      </header>

      <main className="flex-1 overflow-x-auto p-6 bg-white m-6 rounded-xl border border-gray-200 shadow-sm">
        <div className="min-w-[800px]">
          {/* Timeline Header */}
          <div className="flex border-b border-gray-200 pb-2 mb-4">
            <div className="w-64 flex-shrink-0 font-bold text-gray-700">Epics & Milestones</div>
            <div className="flex-1 flex justify-between text-sm font-bold text-gray-500">
              <div className="w-1/4 text-center border-l border-gray-200">March 2026</div>
              <div className="w-1/4 text-center border-l border-gray-200">April 2026</div>
              <div className="w-1/4 text-center border-l border-gray-200 bg-indigo-50/50">May 2026 (Current)</div>
              <div className="w-1/4 text-center border-l border-gray-200">June 2026</div>
            </div>
          </div>

          {/* Tracks */}
          <div className="space-y-6 relative before:absolute before:inset-0 before:ml-64 before:w-px before:bg-gray-200">
            {/* Grid lines */}
            <div className="absolute inset-0 ml-64 flex pointer-events-none">
               <div className="w-1/4 border-r border-dashed border-gray-200"></div>
               <div className="w-1/4 border-r border-dashed border-gray-200"></div>
               <div className="w-1/4 border-r border-dashed border-indigo-200 bg-indigo-50/20"></div>
               <div className="w-1/4 border-r border-dashed border-gray-200"></div>
            </div>

            {/* Track 1 */}
            <div className="flex relative z-10 items-center">
              <div className="w-64 flex-shrink-0 pr-4">
                <h4 className="text-sm font-bold text-gray-800">Frontend React SPA</h4>
                <p className="text-xs text-gray-500">Sudais & Hanzala</p>
              </div>
              <div className="flex-1 relative h-10">
                <div className="absolute left-[5%] right-[60%] top-1 bottom-1 bg-blue-500 rounded-md shadow-sm flex items-center px-3 text-white text-xs font-bold truncate">
                  Dashboard UI & Routing
                </div>
              </div>
            </div>

            {/* Track 2 */}
            <div className="flex relative z-10 items-center">
              <div className="w-64 flex-shrink-0 pr-4">
                <h4 className="text-sm font-bold text-gray-800">Meeting STT Pipeline</h4>
                <p className="text-xs text-gray-500">Sarwar</p>
              </div>
              <div className="flex-1 relative h-10">
                <div className="absolute left-[20%] right-[40%] top-1 bottom-1 bg-purple-500 rounded-md shadow-sm flex items-center px-3 text-white text-xs font-bold truncate">
                  Whisper Integration & Chunking
                </div>
              </div>
            </div>

            {/* Track 3 */}
            <div className="flex relative z-10 items-center">
              <div className="w-64 flex-shrink-0 pr-4">
                <h4 className="text-sm font-bold text-gray-800">LLM Requirements Parser</h4>
                <p className="text-xs text-gray-500">Hanzala & Sarwar</p>
              </div>
              <div className="flex-1 relative h-10">
                <div className="absolute left-[45%] right-[20%] top-1 bottom-1 bg-indigo-600 rounded-md shadow-sm flex items-center px-3 text-white text-xs font-bold truncate ring-2 ring-indigo-300 ring-offset-1">
                  JSON Generation & Mapping
                </div>
              </div>
            </div>

            {/* Milestone Marker */}
            <div className="flex relative z-10 items-center pt-4">
              <div className="w-64 flex-shrink-0 pr-4">
                <h4 className="text-sm font-bold text-red-600">DTS Phase 3 Submission</h4>
              </div>
              <div className="flex-1 relative h-6">
                <div className="absolute left-[62%] w-4 h-4 bg-red-600 rotate-45 transform origin-center -mt-1 shadow-md"></div>
                <div className="absolute left-[62%] ml-6 text-xs font-bold text-red-600">Milestone Due</div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default HomeRoadmap;