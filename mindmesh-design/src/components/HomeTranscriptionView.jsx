import React, { useState } from 'react';
import { useProject } from '../context/ProjectContext';

const getFilename = (path = '') => path.split('/').pop().split('\\').pop() || 'Audio Recording';

// Split transcript into paragraphs for display; each chunk is shown as a block
const splitTranscript = (text = '') =>
  text.split(/\n+/).map((p) => p.trim()).filter(Boolean);

const HomeTranscriptionView = ({ onNavigate }) => {
  const { activeMeeting } = useProject();
  const [search, setSearch] = useState('');

  // Guard: redirect if no meeting selected
  if (!activeMeeting) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">No meeting selected.</p>
          <button onClick={() => onNavigate('home-meetings')} className="text-indigo-600 font-medium hover:underline">
            ← Back to Meetings
          </button>
        </div>
      </div>
    );
  }

  const filename    = getFilename(activeMeeting.audio_path);
  const transcript  = activeMeeting.transcript || '';
  const paragraphs  = splitTranscript(transcript);
  const hasDraft    = !!activeMeeting.draft_backlog;

  const filtered = search.trim()
    ? paragraphs.filter((p) => p.toLowerCase().includes(search.toLowerCase()))
    : paragraphs;

  const handleExport = () => {
    const blob = new Blob([transcript], { type: 'text/plain' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `${filename}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <button
            onClick={() => onNavigate('home-meetings')}
            className="text-gray-500 hover:text-indigo-600 transition-colors font-medium flex items-center gap-1 text-sm"
          >
            ← Back to Meetings
          </button>
          <div className="h-6 w-px bg-gray-300" />
          <div>
            <h1 className="text-xl font-bold text-gray-800">{filename}</h1>
            <p className="text-xs text-gray-500 flex items-center gap-2 mt-1">
              <span>
                {activeMeeting.created_at
                  ? new Date(activeMeeting.created_at).toLocaleString()
                  : ''}
              </span>
              <span className="w-1 h-1 rounded-full bg-gray-400" />
              <span>{paragraphs.length} segments</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 px-3 py-1 bg-green-50 text-green-700 border border-green-200 text-sm font-semibold rounded-full">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            Whisper STT Completed
          </span>
          <button
            onClick={handleExport}
            className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium shadow-sm transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
            Export TXT
          </button>
          {hasDraft && (
            <button
              onClick={() => onNavigate('home-requirements')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium shadow-sm transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              Review Draft
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 flex gap-6">

        {/* Transcript area */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
          <div className="border-b border-gray-100 p-4 bg-gray-50 flex items-center justify-between">
            <div className="relative w-64">
              <input
                type="text"
                placeholder="Search transcript..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <svg className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>
            <div className="text-sm text-gray-500 font-medium">
              {filtered.length} segment{filtered.length !== 1 ? 's' : ''}
            </div>
          </div>

          <div className="p-8 space-y-6 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 220px)' }}>
            {filtered.length === 0 ? (
              <p className="text-gray-400 text-center py-8">
                {transcript ? 'No segments match your search.' : 'Transcript is empty.'}
              </p>
            ) : (
              filtered.map((segment, i) => (
                <div key={i} className="flex gap-4">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 flex-shrink-0 flex items-center justify-center text-indigo-700 font-bold border border-indigo-200 text-sm">
                    {i + 1}
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2 mb-1">
                      <span className="text-xs font-mono text-gray-400">Segment {i + 1}</span>
                    </div>
                    <p className="text-gray-700 leading-relaxed text-[15px]">{segment}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <div className="w-80 flex-shrink-0 flex flex-col gap-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
            <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider mb-3 flex items-center gap-2">
              <svg className="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              Meeting Status
            </h3>
            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex justify-between">
                <span>Status</span>
                <span className="font-semibold text-green-600 capitalize">{activeMeeting.status}</span>
              </div>
              <div className="flex justify-between">
                <span>Segments</span>
                <span className="font-semibold text-gray-800">{paragraphs.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Draft Ready</span>
                <span className={`font-semibold ${hasDraft ? 'text-green-600' : 'text-gray-400'}`}>
                  {hasDraft ? 'Yes' : 'Processing…'}
                </span>
              </div>
            </div>
          </div>

          {hasDraft && (
            <div className="bg-indigo-50 rounded-xl border border-indigo-200 p-5">
              <h3 className="text-sm font-bold text-indigo-800 uppercase tracking-wider mb-2">Draft Backlog Ready</h3>
              <p className="text-sm text-indigo-700 mb-4">
                {activeMeeting.draft_backlog?.epics?.length || 0} epics extracted and ready for your review.
              </p>
              <button
                onClick={() => onNavigate('home-requirements')}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                Review Draft →
              </button>
            </div>
          )}
        </div>

      </main>
    </div>
  );
};

export default HomeTranscriptionView;
