import React, { useState, useEffect } from 'react';
import { Save, Users, Trash2, Shield, Link, RefreshCw, Plus, X, AlertCircle, Copy, Check } from 'lucide-react';
import Sidebar from './Sidebar';
import { useProject } from '../context/ProjectContext';
import * as projectApi from '../api/projectApi';
import { normalizeMember, normalizeList } from '../lib/normalize';

const ProjectSettings = ({ onNavigate }) => {
  const { activeProject, selectProject } = useProject();

  const [name, setName]               = useState('');
  const [description, setDescription] = useState('');
  const [members, setMembers]         = useState([]);
  const [saving, setSaving]           = useState(false);
  const [deleting, setDeleting]       = useState(false);
  const [error, setError]             = useState('');
  const [success, setSuccess]         = useState('');
  const [inviteCode, setInviteCode]   = useState('');
  const [inviteBusy, setInviteBusy]   = useState(false);
  const [copied, setCopied]           = useState(false);

  // Pre-populate from activeProject
  useEffect(() => {
    if (!activeProject) { onNavigate('dashboard'); return; }
    setName(activeProject.name ?? '');
    setDescription(activeProject.description ?? '');

    projectApi.getProjectMembers(activeProject.id)
      .then(({ data }) => setMembers(normalizeList(data.data, normalizeMember)))
      .catch(() => setMembers([]));
  }, [activeProject, onNavigate]);

  const projectId = activeProject?.id;

  // ── Save general info ────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!name.trim()) { setError('Project name is required.'); return; }
    setError(''); setSuccess('');
    setSaving(true);
    try {
      const { data } = await projectApi.updateProject(projectId, { name: name.trim(), description: description.trim() });
      selectProject(data.data ?? { ...activeProject, name, description });
      setSuccess('Project updated successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ── Change member role ───────────────────────────────────────────────────
  const handleRoleChange = async (memberId, role) => {
    setMembers((prev) => prev.map((m) => (m.id === memberId || m.user_id === memberId) ? { ...m, role } : m));
    try {
      await projectApi.updateMemberRole(projectId, memberId, role);
    } catch {
      setError('Failed to update member role.');
    }
  };

  // ── Invite member (generate 6-char code) ─────────────────────────────────
  const handleInvite = async () => {
    if (!projectId) return;
    setInviteBusy(true);
    try {
      const { data } = await projectApi.generateInvite(projectId);
      setInviteCode(data.data?.code || '');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate invite code.');
    } finally {
      setInviteBusy(false);
    }
  };

  const handleCopyCode = () => {
    if (!inviteCode) return;
    navigator.clipboard.writeText(inviteCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // ── Delete project ────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!window.confirm(`Delete "${activeProject?.name}"? This action cannot be undone.`)) return;
    setDeleting(true);
    try {
      await projectApi.deleteProject(projectId);
      selectProject(null);
      onNavigate('dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete project.');
      setDeleting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F4F5F7] font-sans">
      <Sidebar activePage="projects" onNavigate={onNavigate} />

      <div className="flex-1 ml-64 p-8 overflow-y-auto h-screen">

        {/* HEADER */}
        <div className="mb-8 border-b border-neutral-200 pb-4 flex justify-between items-end">
          <div>
            <div className="flex items-center gap-2 text-sm text-neutral-500 mb-1">
              <span className="cursor-pointer hover:text-neutral-800" onClick={() => onNavigate('dashboard')}>Projects</span>
              <span>/</span>
              <span className="cursor-pointer hover:text-neutral-800">{activeProject?.name || '…'}</span>
              <span>/</span>
              <span className="font-semibold text-neutral-900">Settings</span>
            </div>
            <h1 className="text-2xl font-bold text-neutral-900">Project Settings</h1>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-brand-blue hover:bg-brand-darkBlue text-white font-bold rounded-lg shadow-sm transition-colors text-sm disabled:opacity-60"
          >
            <Save size={16} />
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>

        {error   && <div className="mb-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm"><AlertCircle size={16} />{error}</div>}
        {success && <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">{success}</div>}

        <div className="max-w-4xl space-y-8">

          {/* SECTION 1: GENERAL */}
          <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
              <h2 className="font-bold text-neutral-900">General Information</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-neutral-500 uppercase mb-2">Project Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg text-neutral-900 focus:border-brand-blue outline-none transition-all"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-neutral-500 uppercase mb-2">Description</label>
                <textarea
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg text-neutral-900 focus:border-brand-blue outline-none transition-all resize-none"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: TEAM ACCESS */}
          <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50 flex justify-between items-center">
              <h2 className="font-bold text-neutral-900 flex items-center gap-2">
                <Users size={18} className="text-neutral-500" /> Team &amp; Access
              </h2>
              <button
                onClick={handleInvite}
                disabled={inviteBusy}
                className="text-xs font-bold text-brand-blue hover:underline flex items-center gap-1 disabled:opacity-60"
              >
                <Plus size={14} /> {inviteBusy ? 'Generating…' : 'Invite Member'}
              </button>
            </div>

            {/* Invite code banner */}
            {inviteCode && (
              <div className="px-6 py-3 bg-blue-50/50 border-b border-blue-100 flex items-center justify-between gap-4">
                <p className="text-xs text-neutral-600">
                  Share this code with a <span className="font-semibold">registered MindMesh user</span> — they join via “Join with Code”:
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-lg font-bold font-mono tracking-[0.2em] text-brand-blue">{inviteCode}</span>
                  <button
                    onClick={handleCopyCode}
                    className="flex items-center gap-1 px-2.5 py-1 border border-neutral-300 rounded text-xs font-medium text-neutral-600 hover:bg-white transition-colors"
                  >
                    {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
            <div className="divide-y divide-neutral-100">
              {members.length === 0 ? (
                <p className="p-6 text-sm text-neutral-400">No members loaded.</p>
              ) : (
                members.map((member) => {
                  const mid = member.id ?? member.user_id;
                  const mName = member.fullName ?? member.name ?? member.email ?? 'Member';
                  return (
                    <div key={mid} className="p-4 flex items-center justify-between hover:bg-neutral-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-brand-blue text-white flex items-center justify-center font-bold text-sm">
                          {mName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-neutral-900">{mName}</p>
                          <p className="text-xs text-neutral-500">{member.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <select
                          value={member.role ?? 'developer'}
                          onChange={(e) => handleRoleChange(mid, e.target.value)}
                          className="bg-white border border-neutral-300 text-neutral-700 text-xs font-bold py-1.5 px-3 rounded outline-none focus:border-brand-blue"
                        >
                          <option value="PM">PM</option>
                          <option value="developer">Developer</option>
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* SECTION 3: INTEGRATIONS */}
          <div className="bg-white rounded-xl border border-neutral-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-100 bg-neutral-50/50">
              <h2 className="font-bold text-neutral-900 flex items-center gap-2">
                <Link size={18} className="text-neutral-500" /> Project Integrations
              </h2>
            </div>
            <div className="p-6 space-y-6">
              <div className="flex items-start gap-4">
                <div className="mt-1 h-5 w-5 flex items-center justify-center bg-[#0052CC] rounded text-[10px] text-white font-bold">J</div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-neutral-900">Jira Project Key</h3>
                  <p className="text-xs text-neutral-500 mb-2">Link this workspace to a specific Jira Board.</p>
                  <div className="flex gap-2">
                    <input type="text" defaultValue={activeProject?.jira_key || ''} placeholder="e.g. MM-2024" className="flex-1 px-4 py-2 border border-neutral-300 rounded-lg text-sm text-neutral-900 bg-neutral-50" />
                    <button className="px-3 py-2 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 text-neutral-600"><RefreshCw size={16} /></button>
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-4 pt-4 border-t border-neutral-100">
                <div className="mt-1 h-5 w-5 flex items-center justify-center bg-neutral-900 rounded text-[10px] text-white font-bold">G</div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-neutral-900">GitHub Repository</h3>
                  <p className="text-xs text-neutral-500 mb-2">Connect to a repo to track commits and PRs.</p>
                  <div className="flex gap-2">
                    <input type="text" defaultValue={activeProject?.github_repo || ''} placeholder="org/repo" className="flex-1 px-4 py-2 border border-neutral-300 rounded-lg text-sm text-neutral-900 bg-neutral-50" />
                    <button className="px-3 py-2 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 text-neutral-600"><RefreshCw size={16} /></button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 4: DANGER ZONE */}
          <div className="border border-red-200 rounded-xl overflow-hidden bg-red-50/30">
            <div className="px-6 py-4 border-b border-red-100 bg-red-50/50 flex items-center gap-2 text-red-800">
              <Shield size={18} />
              <h2 className="font-bold">Danger Zone</h2>
            </div>
            <div className="p-6 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-neutral-900">Delete Project</h3>
                <p className="text-xs text-neutral-500">This action cannot be undone. All data will be lost.</p>
              </div>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 bg-white border border-red-200 text-red-600 text-sm font-bold rounded-lg hover:bg-red-50 transition-colors shadow-sm disabled:opacity-60"
              >
                {deleting ? 'Deleting…' : 'Delete Project'}
              </button>
            </div>
          </div>

          <div className="pb-12" />
        </div>
      </div>
    </div>
  );
};

export default ProjectSettings;
