import React, { useState } from 'react';
import { X, Key, ArrowRight } from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { toast } from '../lib/toast';

const JoinProjectModal = ({ onClose }) => {
  const [code, setCode]   = useState('');
  const [busy, setBusy]   = useState(false);

  const { joinProject } = useProject();

  // 6-char alphanumeric code, no ambiguous chars — uppercase as the user types
  const handleChange = (e) => {
    const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    setCode(cleaned);
  };

  const handleJoin = async () => {
    if (code.length < 6) { toast.error('Enter the full 6-character invite code.'); return; }
    setBusy(true);
    try {
      await joinProject(code);
      toast.success('Joined project.');
      onClose();
    } catch {
      /* error toasted globally */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-900/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-neutral-200 overflow-hidden">

        <div className="absolute top-4 right-4">
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
            <X size={20} />
          </button>
        </div>

        <div className="px-8 pt-8 pb-4 text-center">
          <div className="mx-auto h-16 w-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 text-brand-blue">
            <Key size={32} />
          </div>
          <h2 className="text-2xl font-bold text-neutral-900">Join a Project</h2>
          <p className="text-sm text-neutral-500 mt-2">Enter the 6-character invite code your PM shared with you.</p>
        </div>

        <div className="p-8">
          <input
            type="text"
            value={code}
            onChange={handleChange}
            onKeyDown={(e) => { if (e.key === 'Enter') handleJoin(); }}
            placeholder="A4XK9M"
            autoFocus
            className="w-full px-4 py-4 mb-6 border border-neutral-300 rounded-lg text-neutral-900 placeholder:text-neutral-300 focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue outline-none transition-all text-center text-2xl font-bold font-mono tracking-[0.3em] uppercase"
          />

          <button
            onClick={handleJoin}
            disabled={busy || code.length < 6}
            className="w-full flex items-center justify-center gap-2 py-3 bg-brand-blue hover:bg-brand-darkBlue text-white font-bold rounded-lg shadow-lg hover:shadow-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {busy ? 'Joining…' : 'Join Project'}
            {!busy && <ArrowRight size={18} />}
          </button>

          <button onClick={onClose} className="w-full mt-4 text-sm text-neutral-500 hover:text-neutral-800 font-medium">
            Cancel
          </button>
        </div>

        <div className="bg-neutral-50 py-3 text-center border-t border-neutral-100">
          <p className="text-xs text-neutral-500">Don't have a code? Ask your Project Manager to invite you.</p>
        </div>

      </div>
    </div>
  );
};

export default JoinProjectModal;
