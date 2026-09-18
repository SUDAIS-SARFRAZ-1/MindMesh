import React from 'react';

const HomeWBSExportModal = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-gray-200 flex items-center justify-center font-sans p-4 relative overflow-hidden">
      {/* Mock Blurred Background to look like it's overlaid on the WBS */}
      <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(#9ca3af 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
      
      {/* Modal Container */}
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl z-10 border border-gray-100 flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
          <h2 className="text-lg font-bold text-gray-800">Export WBS Diagram</h2>
          <button onClick={() => onNavigate('home-wbs')} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-500 mb-4">Select the format to export your generated Work Breakdown Structure.</p>
          
          {/* Options */}
          <label className="flex items-center justify-between p-4 border border-indigo-500 bg-indigo-50 rounded-xl cursor-pointer">
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
              <div>
                <span className="block font-bold text-indigo-900 text-sm">PDF Document</span>
                <span className="text-xs text-indigo-700">Best for sharing and printing</span>
              </div>
            </div>
            <input type="radio" name="exportFormat" defaultChecked className="w-4 h-4 text-indigo-600" />
          </label>

          <label className="flex items-center justify-between p-4 border border-gray-200 hover:bg-gray-50 rounded-xl cursor-pointer">
            <div className="flex items-center gap-3">
              <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
              <div>
                <span className="block font-bold text-gray-800 text-sm">High-Res Image (PNG)</span>
                <span className="text-xs text-gray-500">For presentations</span>
              </div>
            </div>
            <input type="radio" name="exportFormat" className="w-4 h-4 text-indigo-600" />
          </label>

          <label className="flex items-center justify-between p-4 border border-gray-200 hover:bg-gray-50 rounded-xl cursor-pointer">
             <div className="flex items-center gap-3">
              <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"></path></svg>
              <div>
                <span className="block font-bold text-gray-800 text-sm">JSON Structure</span>
                <span className="text-xs text-gray-500">Raw data for developers</span>
              </div>
            </div>
            <input type="radio" name="exportFormat" className="w-4 h-4 text-indigo-600" />
          </label>

          {/* Checkboxes */}
          <div className="pt-4 border-t border-gray-100 space-y-2">
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input type="checkbox" defaultChecked className="rounded text-indigo-600 focus:ring-indigo-500" />
              Include AI Extracted Descriptions
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input type="checkbox" defaultChecked className="rounded text-indigo-600 focus:ring-indigo-500" />
              Include Team Assignees
            </label>
          </div>
        </div>

        <div className="p-6 bg-gray-50 border-t border-gray-100 flex gap-3">
          <button onClick={() => onNavigate('home-wbs')} className="flex-1 bg-white border border-gray-300 text-gray-700 font-medium py-2 rounded-lg hover:bg-gray-100 transition-colors">Cancel</button>
          <button className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 rounded-lg transition-colors flex justify-center items-center gap-2">
             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
             Export WBS
          </button>
        </div>
      </div>
    </div>
  );
};

export default HomeWBSExportModal;