import React, { useState } from 'react';
import { X, UploadCloud, ShieldCheck, Copy, Check, UserPlus, ArrowRight } from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import { toast } from '../lib/toast';
import * as projectApi from '../api/projectApi';

const CreateProjectModal = ({ onClose }) => {
  const { createProject, selectProject } = useProject();
  const { user } = useAuth();

  // step: 'form' | 'invite'
  const [step, setStep]               = useState('form');
  const [name, setName]               = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy]               = useState(false);
  const [createdProject, setCreatedProject] = useState(null);

  // invite state
  const [code, setCode]           = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [copied, setCopied]       = useState(false);

  const creatorName = user?.fullName || user?.name || 'You';

  const handleCreate = async () => {
    if (!name.trim()) { toast.error('Project name is required.'); return; }
    setBusy(true);
    try {
      const project = await createProject(name.trim(), description.trim());
      setCreatedProject(project);
      selectProject(project);          // make it the active project
      setStep('invite');               // move to the invite step
      toast.success('Project created.');
    } catch {
      /* error toasted globally */
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateCode = async () => {
    if (!createdProject?.id) return;
    setInviteBusy(true);
    try {
      const { data } = await projectApi.generateInvite(createdProject.id);
      setCode(data.data?.code || '');
    } catch {
      /* error toasted globally */
    } finally {
      setInviteBusy(false);
    }
  };

  const handleCopy = () => {
    if (!code) return;
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-900/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-neutral-200 overflow-hidden">

        {/* Header */}
        <div className="px-8 py-6 border-b border-neutral-100 flex justify-between items-center bg-neutral-50/50">
          <div>
            <h2 className="text-xl font-bold text-neutral-900">
              {step === 'form' ? 'Create New Project' : 'Invite Your Team'}
            </h2>
            <p className="text-sm text-neutral-500 mt-1">
              {step === 'form'
                ? 'Initialize your workspace for the AI Agents.'
                : 'Project created — now add your team members.'}
            </p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 transition-colors">
            <X size={24} />
          </button>
        </div>

        {/* ─────────── STEP 1: FORM ─────────── */}
        {step === 'form' && (
          <>
            <div className="p-8 space-y-6">
              {/* PM-by-default banner */}
              <div className="flex items-start gap-3 p-4 bg-brand-lightPurple/40 border border-brand-purple/20 rounded-lg">
                <div className="p-1.5 bg-brand-purple rounded-md shrink-0">
                  <ShieldCheck size={16} className="text-white" />
                </div>
                <div className="text-sm">
                  <p className="font-semibold text-neutral-900">
                    {creatorName} will be the Project Manager (PM)
                  </p>
                  <p className="text-neutral-500 mt-0.5">
                    As creator, you get full control — invite members, manage roles, approve backlogs, and run sprints.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-2">Project Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., MindMesh Development Phase 2"
                  className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg text-neutral-900 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue outline-none transition-all"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-semibold text-neutral-700">Description &amp; Scope</label>
                  <span className="text-xs font-medium text-brand-purple bg-brand-lightPurple px-2 py-0.5 rounded-full">Required for AI Context</span>
                </div>
                <textarea
                  rows="4"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the high-level goals of your project. The Project Planning Agent will use this context to generate user stories..."
                  className="w-full px-4 py-3 border border-neutral-300 rounded-lg text-neutral-900 placeholder:text-neutral-400 focus:ring-2 focus:ring-brand-blue/20 focus:border-brand-blue outline-none transition-all resize-none"
                />
              </div>
            </div>

            <div className="px-8 py-5 bg-neutral-50 border-t border-neutral-100 flex justify-end gap-3">
              <button
                onClick={onClose}
                disabled={busy}
                className="px-6 py-2.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/50 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={busy}
                className="flex items-center gap-2 px-6 py-2.5 bg-brand-blue hover:bg-brand-darkBlue text-white font-medium rounded-lg shadow-sm hover:shadow-md transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <UploadCloud size={18} />
                {busy ? 'Creating…' : 'Create Project'}
              </button>
            </div>
          </>
        )}

        {/* ─────────── STEP 2: INVITE ─────────── */}
        {step === 'invite' && (
          <>
            <div className="p-8 space-y-6">
              {/* success line */}
              <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
                <Check size={18} className="text-green-600 shrink-0" />
                <p className="text-sm text-green-800">
                  <span className="font-semibold">{createdProject?.name}</span> created. You're the PM.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-neutral-900 mb-1 flex items-center gap-2">
                  <UserPlus size={16} className="text-brand-blue" /> Invite members
                </h3>
                <p className="text-sm text-neutral-500 mb-4">
                  Generate an invite code and share it. <span className="font-medium text-neutral-700">Only people already registered on MindMesh</span> can join — they enter this code under <span className="font-medium">“Join with Code”</span>.
                </p>

                {!code ? (
                  <button
                    onClick={handleGenerateCode}
                    disabled={inviteBusy}
                    className="flex items-center gap-2 px-5 py-2.5 bg-brand-blue hover:bg-brand-darkBlue text-white font-medium rounded-lg shadow-sm transition-colors disabled:opacity-60"
                  >
                    <UserPlus size={16} />
                    {inviteBusy ? 'Generating…' : 'Generate Invite Code'}
                  </button>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="flex-1 flex items-center justify-center gap-2 px-4 py-4 bg-neutral-50 border-2 border-dashed border-brand-blue/40 rounded-lg">
                      <span className="text-3xl font-bold font-mono tracking-[0.3em] text-neutral-900">{code}</span>
                    </div>
                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1.5 px-4 py-4 border border-neutral-300 rounded-lg text-sm font-medium text-neutral-600 hover:bg-neutral-50 transition-colors"
                    >
                      {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}

                {code && (
                  <p className="text-xs text-neutral-400 mt-3">This code expires in 48 hours. Generate a new one anytime from Project Settings.</p>
                )}
              </div>
            </div>

            <div className="px-8 py-5 bg-neutral-50 border-t border-neutral-100 flex justify-between items-center">
              {code ? (
                <button
                  onClick={handleGenerateCode}
                  disabled={inviteBusy}
                  className="text-sm font-medium text-neutral-500 hover:text-brand-blue transition-colors"
                >
                  Generate another code
                </button>
              ) : <span />}
              <button
                onClick={onClose}
                className="flex items-center gap-2 px-6 py-2.5 bg-brand-blue hover:bg-brand-darkBlue text-white font-medium rounded-lg shadow-sm transition-all"
              >
                Done
                <ArrowRight size={18} />
              </button>
            </div>
          </>
        )}

      </div>
    </div>
  );
};

export default CreateProjectModal;
