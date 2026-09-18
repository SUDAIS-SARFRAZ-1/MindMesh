import React from 'react';

const HomeSettingsPanel = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center shadow-sm">
         <button onClick={() => onNavigate('home-overview')} className="text-gray-500 hover:text-indigo-600 font-medium flex items-center gap-1 text-sm mr-4">← Back</button>
         <h1 className="text-xl font-bold text-gray-800">System Settings</h1>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-6 flex gap-8 mt-4">
        {/* Left Nav */}
        <aside className="w-64 flex-shrink-0">
          <nav className="flex flex-col gap-1">
            <button className="text-left px-4 py-2 rounded-lg font-medium text-gray-600 hover:bg-gray-100">General Profile</button>
            <button className="text-left px-4 py-2 rounded-lg font-medium bg-indigo-50 text-indigo-700">Security & Encryption</button>
            <button className="text-left px-4 py-2 rounded-lg font-medium text-gray-600 hover:bg-gray-100">API & Integrations</button>
            <button className="text-left px-4 py-2 rounded-lg font-medium text-gray-600 hover:bg-gray-100">Notification (SSE)</button>
          </nav>
        </aside>

        {/* Right Content */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <h2 className="text-2xl font-semibold text-gray-800 mb-6">Security & Encryption Constraints</h2>
          
          <div className="space-y-8">
            {/* Toggle 1 */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-6">
              <div>
                <h3 className="text-base font-bold text-gray-800">AES-256 Data Encryption</h3>
                <p className="text-sm text-gray-500 mt-1 max-w-md">Enforce standard AES-256 encryption on all stored project data, including generated WBS structures and audio transcripts.</p>
              </div>
              <div className="relative inline-block w-12 mr-2 align-middle select-none">
                <input type="checkbox" checked readOnly className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 border-indigo-500 appearance-none cursor-pointer translate-x-6 transition-transform duration-200 ease-in-out"/>
                <label className="toggle-label block overflow-hidden h-6 rounded-full bg-indigo-500 cursor-pointer"></label>
              </div>
            </div>

            {/* Toggle 2 */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-6">
              <div>
                <h3 className="text-base font-bold text-gray-800">JWT Authentication Rotation</h3>
                <p className="text-sm text-gray-500 mt-1 max-w-md">Automatically rotate JSON Web Tokens every 15 minutes to secure PM and Developer sessions.</p>
              </div>
              <div className="relative inline-block w-12 mr-2 align-middle select-none">
                <input type="checkbox" checked readOnly className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 border-indigo-500 appearance-none cursor-pointer translate-x-6 transition-transform duration-200 ease-in-out"/>
                <label className="toggle-label block overflow-hidden h-6 rounded-full bg-indigo-500 cursor-pointer"></label>
              </div>
            </div>

            {/* API Keys */}
            <div>
               <h3 className="text-base font-bold text-gray-800 mb-3">Whisper STT Integration Key</h3>
               <div className="flex gap-3">
                 <input type="password" value="sk-xxxxxxxxxxxxxxxxxxxxxxxx" readOnly className="flex-1 bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg block w-full p-2.5 outline-none" />
                 <button className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium border border-gray-300">Regenerate</button>
               </div>
            </div>

            <div className="pt-4 flex justify-end">
               <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-medium shadow-sm transition-colors">Save Configurations</button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default HomeSettingsPanel;