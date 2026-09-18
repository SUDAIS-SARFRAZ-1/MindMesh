import React, { useState, useEffect, useRef } from 'react';
import { X, KeyRound, Search, Copy, Check, UserPlus, Loader2, Mail } from 'lucide-react';
import * as projectApi from '../api/projectApi';
import * as userApi from '../api/userApi';

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

const InviteMemberModal = ({ projectId, members = [], onClose, onMembersChanged }) => {
  const [tab, setTab] = useState('email'); // 'email' | 'code'

  // existing member ids for "already a member" marking
  const memberIds = new Set(members.map((m) => String(m.id ?? m.user_id)));

  // ── Code tab ───────────────────────────────────────────────────────────────
  const [code, setCode]           = useState('');
  const [codeBusy, setCodeBusy]   = useState(false);
  const [codeError, setCodeError] = useState('');
  const [copied, setCopied]       = useState(false);

  const generateCode = async () => {
    setCodeError('');
    setCodeBusy(true);
    try {
      const { data } = await projectApi.generateInvite(projectId);
      setCode(data.data?.code || '');
    } catch (err) {
      setCodeError(err.response?.data?.message || 'Failed to generate code.');
    } finally {
      setCodeBusy(false);
    }
  };

  const copyCode = () => {
    if (!code) return;
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // ── Email tab (debounced search) ────────────────────────────────────────────
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [addedIds, setAddedIds] = useState(new Set()); // newly added this session
  const [addingId, setAddingId] = useState(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    const q = query.trim();
    clearTimeout(debounceRef.current);

    if (q.length < 2) { setResults([]); setSearching(false); setSearchError(''); return; }

    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const { data } = await userApi.searchUsers(q);
        setResults(data.data ?? []);
        setSearchError('');
      } catch (err) {
        setSearchError(err.response?.data?.message || 'Search failed.');
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const handleAdd = async (u) => {
    setAddingId(u.user_id);
    try {
      await projectApi.addMember(projectId, u.user_id);
      setAddedIds((prev) => new Set(prev).add(String(u.user_id)));
      onMembersChanged?.();
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Failed to add member.');
    } finally {
      setAddingId(null);
    }
  };

  const statusFor = (userId) => {
    const id = String(userId);
    if (memberIds.has(id) || addedIds.has(id)) return 'member';
    return 'addable';
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-neutral-900/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg bg-white rounded-xl shadow-2xl border border-neutral-200 overflow-hidden">

        {/* Header */}
        <div className="px-6 py-5 border-b border-neutral-100 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">Invite Members</h2>
            <p className="text-xs text-neutral-500 mt-0.5">Add registered MindMesh users to this project.</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600"><X size={22} /></button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-neutral-100 px-6">
          <button
            onClick={() => setTab('email')}
            className={`flex items-center gap-2 px-1 py-3 mr-6 text-sm font-semibold border-b-2 transition-colors ${tab === 'email' ? 'border-brand-blue text-brand-blue' : 'border-transparent text-neutral-500 hover:text-neutral-700'}`}
          >
            <Search size={16} /> Search by Email
          </button>
          <button
            onClick={() => setTab('code')}
            className={`flex items-center gap-2 px-1 py-3 text-sm font-semibold border-b-2 transition-colors ${tab === 'code' ? 'border-brand-blue text-brand-blue' : 'border-transparent text-neutral-500 hover:text-neutral-700'}`}
          >
            <KeyRound size={16} /> Invite by Code
          </button>
        </div>

        {/* ─── Email tab ─── */}
        {tab === 'email' && (
          <div className="p-6">
            <div className="relative mb-4">
              <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
                placeholder="Type an email or name…"
                className="w-full pl-10 pr-10 py-2.5 border border-neutral-300 rounded-lg text-sm focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue outline-none transition-all"
              />
              {searching && <Loader2 size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-blue animate-spin" />}
            </div>

            {searchError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-3">{searchError}</p>
            )}

            <div className="min-h-[180px] max-h-[280px] overflow-y-auto">
              {query.trim().length < 2 ? (
                <div className="text-center text-sm text-neutral-400 py-12">
                  Start typing to find registered MindMesh users.
                </div>
              ) : !searching && results.length === 0 ? (
                <div className="text-center text-sm text-neutral-400 py-12">
                  No users found for “{query.trim()}”.
                </div>
              ) : (
                <div className="space-y-1">
                  {results.map((u) => {
                    const status = statusFor(u.user_id);
                    return (
                      <div key={u.user_id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-neutral-50 transition-colors">
                        <div className="h-9 w-9 rounded-full bg-brand-purple/10 text-brand-purple flex items-center justify-center text-xs font-bold shrink-0">
                          {getInitials(u.full_name)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-neutral-900 truncate">{u.full_name}</p>
                          <p className="text-xs text-neutral-500 truncate">{u.email}</p>
                        </div>
                        {status === 'member' ? (
                          <span className="flex items-center gap-1 text-xs font-medium text-green-600 shrink-0">
                            <Check size={14} /> Member
                          </span>
                        ) : (
                          <button
                            onClick={() => handleAdd(u)}
                            disabled={addingId === u.user_id}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-blue hover:bg-brand-darkBlue text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-60 shrink-0"
                          >
                            {addingId === u.user_id
                              ? <Loader2 size={14} className="animate-spin" />
                              : <UserPlus size={14} />}
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── Code tab ─── */}
        {tab === 'code' && (
          <div className="p-6">
            <p className="text-sm text-neutral-500 mb-5">
              Generate a 6-character code and share it. Only registered MindMesh users can redeem it via <span className="font-medium text-neutral-700">“Join with Code”</span>.
            </p>

            {codeError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-4">{codeError}</p>
            )}

            {!code ? (
              <button
                onClick={generateCode}
                disabled={codeBusy}
                className="flex items-center gap-2 px-5 py-2.5 bg-brand-blue hover:bg-brand-darkBlue text-white font-medium rounded-lg shadow-sm transition-colors disabled:opacity-60"
              >
                <KeyRound size={16} />
                {codeBusy ? 'Generating…' : 'Generate Invite Code'}
              </button>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <div className="flex-1 flex items-center justify-center px-4 py-4 bg-neutral-50 border-2 border-dashed border-brand-blue/40 rounded-lg">
                    <span className="text-3xl font-bold font-mono tracking-[0.3em] text-neutral-900">{code}</span>
                  </div>
                  <button
                    onClick={copyCode}
                    className="flex items-center gap-1.5 px-4 py-4 border border-neutral-300 rounded-lg text-sm font-medium text-neutral-600 hover:bg-neutral-50 transition-colors"
                  >
                    {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <p className="text-xs text-neutral-400">Expires in 48 hours.</p>
                  <button onClick={generateCode} disabled={codeBusy} className="text-xs font-medium text-neutral-500 hover:text-brand-blue">
                    Generate another
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 bg-neutral-50 border-t border-neutral-100 flex justify-end">
          <button onClick={onClose} className="px-5 py-2 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/50 rounded-lg transition-colors">
            Done
          </button>
        </div>

      </div>
    </div>
  );
};

export default InviteMemberModal;
