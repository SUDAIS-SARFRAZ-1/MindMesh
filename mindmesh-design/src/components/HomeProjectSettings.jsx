import React, { useState, useEffect, useCallback } from 'react';
import {
  Copy, Check, Shield, Users, Settings, Plug, Trash2,
  Save, Crown, Code, BarChart3, Activity, Clock,
  Calendar, AlertTriangle, Loader2, RefreshCw, ChevronRight,
  X, Sparkles,
} from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import * as projectApi from '../api/projectApi';
import { normalizeMember, normalizeList } from '../lib/normalize';
import { toast } from '../lib/toast';
import Sidebar from './Sidebar';

// ── helpers ───────────────────────────────────────────────────────────────────
const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?';

const colorFor = (key = '') => {
  const COLORS = [
    'bg-indigo-100 text-indigo-700', 'bg-blue-100 text-blue-700',
    'bg-purple-100 text-purple-700', 'bg-green-100 text-green-700',
    'bg-orange-100 text-orange-700', 'bg-pink-100 text-pink-700',
  ];
  return COLORS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
};

const timeAgo = (dateStr) => {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

const TABS = [
  { id: 'general',      label: 'General',       icon: <Settings size={16} /> },
  { id: 'team',         label: 'Team Members',  icon: <Users    size={16} /> },
  { id: 'activity',     label: 'Activity',      icon: <Activity size={16} /> },
  { id: 'integrations', label: 'Integrations',  icon: <Plug     size={16} /> },
  { id: 'danger',       label: 'Danger Zone',   icon: <Trash2   size={16} /> },
];

// ── Main component ────────────────────────────────────────────────────────────
const HomeProjectSettings = ({ onNavigate }) => {
  const { activeProject, selectProject, fetchProjects } = useProject();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('general');

  // Derive whether current user is PM
  const [members, setMembers]         = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const loadMembers = useCallback(() => {
    if (!activeProject?.id) return;
    const load = async () => {
      setLoadingMembers(true);
      try {
        const { data } = await projectApi.getProjectMembers(activeProject.id);
        setMembers(normalizeList(data.data, normalizeMember));
      } catch { setMembers([]); }
      finally { setLoadingMembers(false); }
    };
    load();
  }, [activeProject?.id]);

  useEffect(() => { loadMembers(); }, [loadMembers]);

  const isPM = members.some(
    (m) => String(m.user_id) === String(user?.id ?? user?.user_id) && m.role === 'PM'
  );

  if (!activeProject) {
    return (
      <div className="flex min-h-screen bg-gray-50 font-sans">
        <Sidebar activePage="home-project-settings" onNavigate={onNavigate} />
        <div className="flex-1 ml-64 flex items-center justify-center text-gray-400">Select a project first.</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50 font-sans">
      <Sidebar activePage="home-project-settings" onNavigate={onNavigate} />
      <div className="flex-1 ml-64 flex flex-col">

        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
          <div>
            <h1 className="text-xl font-bold text-gray-800">{activeProject.name} — Settings</h1>
            <p className="text-xs text-gray-400 mt-0.5">Manage your project configuration, team, and integrations.</p>
          </div>
          <span className={`text-xs font-bold px-3 py-1 rounded-full ${isPM ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-gray-100 text-gray-500 border border-gray-200'}`}>
            {isPM ? '👑 Project Manager' : 'Developer'}
          </span>
        </header>

        <div className="flex flex-1 max-w-6xl w-full mx-auto p-6 gap-6">
          {/* Sidebar nav */}
          <aside className="w-52 shrink-0">
            <nav className="flex flex-col gap-0.5">
              {TABS.map(({ id, label, icon }) => (
                <button key={id} onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                    activeTab === id
                      ? id === 'danger' ? 'bg-red-50 text-red-700' : 'bg-indigo-50 text-indigo-700'
                      : id === 'danger' ? 'text-red-500 hover:bg-red-50' : 'text-gray-600 hover:bg-gray-100'
                  }`}>
                  {icon} {label}
                </button>
              ))}
            </nav>
          </aside>

          {/* Content */}
          <main className="flex-1 min-w-0 space-y-5 pb-16">
            {activeTab === 'general'      && <GeneralTab      project={activeProject} isPM={isPM} selectProject={selectProject} />}
            {activeTab === 'team'         && <TeamTab         project={activeProject} isPM={isPM} members={members} loadingMembers={loadingMembers} onRefresh={loadMembers} onNavigate={onNavigate} />}
            {activeTab === 'activity'     && <ActivityTab     project={activeProject} />}
            {activeTab === 'integrations' && <IntegrationsTab project={activeProject} onNavigate={onNavigate} />}
            {activeTab === 'danger'       && <DangerTab       project={activeProject} isPM={isPM} fetchProjects={fetchProjects} onNavigate={onNavigate} />}
          </main>
        </div>
      </div>
    </div>
  );
};

// ── General Tab ───────────────────────────────────────────────────────────────
const GeneralTab = ({ project, isPM, selectProject }) => {
  const [name, setName]           = useState(project.name || '');
  const [desc, setDesc]           = useState(project.description || '');
  const [duration, setDuration]   = useState(project.sprint_duration ?? 14);
  const [saving, setSaving]       = useState(false);
  const [metrics, setMetrics]     = useState(null);

  // Sync form fields when project changes
  const pid = project.id;
  useEffect(() => {
    setName(project.name || '');
    setDesc(project.description || '');
    setDuration(project.sprint_duration ?? 14);
    projectApi.getMetrics(pid).then(({ data }) => setMetrics(data.data)).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);

  const handleSave = async () => {
    if (!name.trim()) { toast.error('Project name cannot be empty.'); return; }
    setSaving(true);
    try {
      const { data } = await projectApi.updateProject(project.id, {
        name: name.trim(), description: desc.trim(), sprint_duration: Number(duration),
      });
      selectProject(data.data ?? { ...project, name: name.trim(), description: desc.trim() });
      toast.success('Project updated successfully.');
    } catch {
      /* error toasted globally */
    } finally { setSaving(false); }
  };

  const created = project.created_at
    ? new Date(project.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : '—';

  return (
    <>
      {/* Project info card */}
      <Card title="Project Information" desc="Basic details about this project.">
        <Field label="Project Name">
          <input value={name} onChange={(e) => setName(e.target.value)} disabled={!isPM}
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:border-indigo-500 outline-none disabled:bg-gray-50 disabled:text-gray-500" />
        </Field>
        <Field label="Description">
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} disabled={!isPM} rows={3}
            placeholder="What is this project about?"
            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:border-indigo-500 outline-none resize-none disabled:bg-gray-50 disabled:text-gray-500" />
        </Field>
        <Field label="Sprint Duration (days)">
          <select value={duration} onChange={(e) => setDuration(e.target.value)} disabled={!isPM}
            className="w-40 px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:border-indigo-500 outline-none disabled:bg-gray-50">
            {[7, 10, 14, 21, 28].map((d) => (
              <option key={d} value={d}>{d} days {d === 14 ? '(recommended)' : ''}</option>
            ))}
          </select>
        </Field>
        {isPM && (
          <div className="flex justify-end pt-2">
            <button onClick={handleSave} disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm disabled:opacity-60">
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        )}
        {!isPM && <p className="text-xs text-gray-400 mt-2">Only the Project Manager can edit project settings.</p>}
      </Card>

      {/* Quick stats */}
      <Card title="Project Stats" desc="Live snapshot from the database.">
        {!metrics ? (
          <div className="flex items-center gap-2 text-sm text-gray-400"><Loader2 size={14} className="animate-spin" /> Loading…</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Tasks',  value: metrics.total_tasks      ?? 0, color: 'text-gray-800'   },
              { label: 'Completed',    value: metrics.done_tasks        ?? 0, color: 'text-green-600'  },
              { label: 'In Progress',  value: metrics.in_progress_tasks ?? 0, color: 'text-blue-600'   },
              { label: 'Progress',     value: `${metrics.progress_percent ?? 0}%`, color: 'text-indigo-600' },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-gray-50 rounded-xl p-4 text-center border border-gray-100">
                <p className={`text-2xl font-bold ${color}`}>{value}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Meta */}
      <Card title="Project Details" desc="">
        <div className="space-y-3 text-sm">
          <Row label="Project ID"><code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono">{project.id ?? project.project_id}</code></Row>
          <Row label="Created"><span className="flex items-center gap-1.5 text-gray-600"><Calendar size={13} /> {created}</span></Row>
          <Row label="Sprint Duration"><span className="text-gray-600">{project.sprint_duration ?? 14} days per sprint</span></Row>
        </div>
      </Card>
    </>
  );
};

// ── Team Tab ──────────────────────────────────────────────────────────────────
const TeamTab = ({ project, isPM, members, loadingMembers, onRefresh, onNavigate }) => {
  const [inviteCode, setInviteCode]   = useState('');
  const [inviteBusy, setInviteBusy]   = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [copied, setCopied]           = useState(false);
  const [roleUpdating, setRoleUpdating] = useState(null);

  const handleGenerateInvite = async () => {
    setInviteError(''); setInviteBusy(true);
    try {
      const { data } = await projectApi.generateInvite(project.id);
      setInviteCode(data.data?.code || '');
    } catch (err) {
      setInviteError(err.response?.data?.message || 'Failed to generate invite code.');
    } finally { setInviteBusy(false); }
  };

  const handleCopy = () => {
    if (!inviteCode) return;
    navigator.clipboard.writeText(inviteCode).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };

  const handleRoleChange = async (member, newRole) => {
    setRoleUpdating(member.user_id);
    try {
      await projectApi.updateMemberRole(project.id, member.user_id, newRole);
      onRefresh();
      toast.success(`${member.name || member.fullName || 'Member'} is now ${newRole === 'PM' ? 'Project Manager' : 'Developer'}.`);
    } catch {
      /* error toasted globally */
    } finally { setRoleUpdating(null); }
  };

  return (
    <>
      {isPM && (
        <Card title="Invite by Code" desc='Only registered MindMesh users can join. Share this code — they enter it under "Join with Code".'>

          {inviteError && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-3">{inviteError}</p>}
          <div className="flex gap-3 items-center">
            <div className="flex-1">
              {inviteCode ? (
                <div className="px-4 py-3 bg-white border-2 border-dashed border-indigo-300 rounded-lg text-center">
                  <span className="text-2xl font-bold font-mono tracking-[0.3em] text-gray-900">{inviteCode}</span>
                </div>
              ) : (
                <div className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-400">
                  Click "Generate Code" to create an invite link.
                </div>
              )}
            </div>
            {inviteCode && (
              <button onClick={handleCopy}
                className="flex items-center gap-1.5 px-4 py-3 border border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50">
                {copied ? <Check size={15} className="text-green-600" /> : <Copy size={15} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            )}
            <button onClick={handleGenerateInvite} disabled={inviteBusy}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-5 py-3 rounded-lg disabled:opacity-60">
              {inviteBusy ? 'Generating…' : inviteCode ? 'New Code' : 'Generate Code'}
            </button>
          </div>
          {inviteCode && <p className="text-xs text-gray-400 mt-2">This code expires in 48 hours.</p>}
        </Card>
      )}

      <Card
        title={`Active Members (${members.length})`}
        desc=""
        action={<button onClick={onRefresh} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600"><RefreshCw size={14} /></button>}
      >
        {loadingMembers ? (
          <div className="space-y-3">
            {[1,2,3].map((i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="w-10 h-10 rounded-full bg-gray-100" />
                <div className="flex-1 space-y-2"><div className="h-4 w-32 bg-gray-100 rounded" /><div className="h-3 w-48 bg-gray-100 rounded" /></div>
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm text-gray-400 py-2">No members found.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {members.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isPM={isPM}
                projectId={project.id}
                roleUpdating={roleUpdating === member.user_id}
                onRoleChange={handleRoleChange}
                onRefresh={onRefresh}
              />
            ))}
          </div>
        )}
        <p className="text-xs text-gray-400 mt-4 flex items-center gap-1.5">
          <Sparkles size={12} className="text-indigo-400" /> Skills power skill-based Auto-assign on the Sprint board.
        </p>
        <button onClick={() => onNavigate('home-rbac')}
          className="mt-3 flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700">
          <Shield size={14} /> View full permissions matrix →
        </button>
      </Card>
    </>
  );
};

// ── Member row with role control + skills editor ──────────────────────────────
const MemberRow = ({ member, isPM, projectId, roleUpdating, onRoleChange, onRefresh }) => {
  const name = member.fullName || member.name || member.email || 'Unknown';
  const isDev = (member.role || 'developer') === 'developer';
  const [skills, setSkills] = useState(
    String(member.skills || '').split(',').map((s) => s.trim()).filter(Boolean)
  );
  const [input, setInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSkills(String(member.skills || '').split(',').map((s) => s.trim()).filter(Boolean));
  }, [member.skills]);

  const persist = async (next) => {
    setSkills(next);
    setSaving(true);
    try {
      await projectApi.updateMemberSkills(projectId, member.user_id, next);
      onRefresh();
    } catch { /* toasted globally */ }
    finally { setSaving(false); }
  };

  const addSkill = () => {
    const v = input.trim().toLowerCase();
    if (!v || skills.includes(v)) { setInput(''); return; }
    persist([...skills, v]);
    setInput('');
  };
  const removeSkill = (s) => persist(skills.filter((x) => x !== s));

  return (
    <div className="py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${colorFor(name)}`}>
            {getInitials(name)}
          </div>
          <div>
            <p className="font-medium text-gray-800 text-sm">{name}</p>
            <p className="text-xs text-gray-400">{member.email}</p>
          </div>
        </div>
        {isPM ? (
          roleUpdating ? <Loader2 size={14} className="animate-spin text-gray-400" /> : (
            <select
              value={member.role || 'developer'}
              onChange={(e) => onRoleChange(member, e.target.value)}
              className="text-xs font-medium border border-gray-200 rounded-lg px-2 py-1 outline-none focus:border-indigo-400 bg-white cursor-pointer"
            >
              <option value="PM">Project Manager</option>
              <option value="developer">Developer</option>
            </select>
          )
        ) : (
          <span className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full border ${
            member.role === 'PM' ? 'text-indigo-700 bg-indigo-50 border-indigo-200' : 'text-gray-600 bg-gray-50 border-gray-200'}`}>
            {member.role === 'PM' ? <Crown size={11} /> : <Code size={11} />}
            {member.role === 'PM' ? 'PM' : 'Developer'}
          </span>
        )}
      </div>

      {/* Skills — only for developers (PMs aren't auto-assigned) */}
      {isDev && (
        <div className="mt-2.5 ml-13 pl-13 flex flex-wrap items-center gap-1.5" style={{ marginLeft: '52px' }}>
          {skills.length === 0 && !isPM && (
            <span className="text-xs text-gray-300 italic">No skills listed</span>
          )}
          {skills.map((s) => (
            <span key={s} className="inline-flex items-center gap-1 text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full pl-2 pr-1 py-0.5">
              {s}
              {isPM && (
                <button onClick={() => removeSkill(s)} className="hover:text-red-500" title="Remove skill">
                  <X size={11} />
                </button>
              )}
            </span>
          ))}
          {isPM && (
            <span className="inline-flex items-center gap-1">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}
                placeholder="+ add skill"
                className="text-[11px] w-24 px-2 py-0.5 border border-dashed border-gray-200 rounded-full outline-none focus:border-indigo-400 focus:w-32 transition-all"
              />
              {saving && <Loader2 size={11} className="animate-spin text-gray-300" />}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

// ── Activity Tab ──────────────────────────────────────────────────────────────
const ActivityTab = ({ project }) => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading]       = useState(true);

  const load = useCallback(() => {
    const run = async () => {
      setLoading(true);
      try {
        const { data } = await projectApi.getActivities(project.id);
        setActivities(data.data ?? []);
      } catch { setActivities([]); }
      finally { setLoading(false); }
    };
    run();
  }, [project.id]);

  useEffect(() => { load(); }, [load]);

  const STATUS_COLORS = {
    done:        'bg-green-100 text-green-700',
    in_progress: 'bg-blue-100 text-blue-700',
    review:      'bg-yellow-100 text-yellow-700',
    backlog:     'bg-gray-100 text-gray-500',
  };

  return (
    <Card
      title="Recent Activity"
      desc="Last 20 task updates across this project."
      action={<button onClick={load} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600"><RefreshCw size={14} /></button>}
    >
      {loading ? (
        <div className="space-y-3">
          {[1,2,3,4,5].map((i) => (
            <div key={i} className="flex items-center gap-3 animate-pulse">
              <div className="w-8 h-8 rounded-full bg-gray-100 shrink-0" />
              <div className="flex-1 space-y-1.5"><div className="h-3.5 w-48 bg-gray-100 rounded" /><div className="h-3 w-24 bg-gray-100 rounded" /></div>
            </div>
          ))}
        </div>
      ) : activities.length === 0 ? (
        <div className="text-center py-8 text-gray-400 text-sm">No activity yet. Complete some tasks to see them here.</div>
      ) : (
        <div className="divide-y divide-gray-50">
          {activities.map((a, i) => (
            <div key={a.task_id ?? i} className="flex items-start gap-3 py-3 first:pt-0">
              <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${colorFor(a.actor_name || 'x')}`}>
                {getInitials(a.actor_name || '?')}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-800 font-medium truncate">{a.title}</p>
                <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1.5">
                  <Clock size={11} /> {timeAgo(a.updated_at)}
                  {a.actor_name && <> · {a.actor_name}</>}
                </p>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize shrink-0 ${STATUS_COLORS[a.status] ?? STATUS_COLORS.backlog}`}>
                {a.status?.replace('_', ' ')}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};

// ── Integrations Tab ──────────────────────────────────────────────────────────
const INTEGRATIONS = [
  {
    name: 'Jira Export', letter: 'J', color: 'bg-[#0052CC]',
    desc: 'Export all epics, stories and tasks to a Jira-compatible CSV.',
    action: 'Export CSV', available: true,
  },
  {
    name: 'WBS Diagram', letter: 'W', color: 'bg-indigo-600',
    desc: 'View the Work Breakdown Structure diagram for this project.',
    action: 'Open WBS', available: true, nav: 'home-wbs',
  },
  {
    name: 'Roadmap', letter: 'R', color: 'bg-purple-600',
    desc: 'Timeline view of all sprints and milestones.',
    action: 'Open Roadmap', available: true, nav: 'home-roadmap-view',
  },
  {
    name: 'GitHub', letter: 'G', color: 'bg-neutral-900',
    desc: 'Link commits and PRs to tasks for velocity tracking.',
    action: 'Coming soon', available: false,
  },
  {
    name: 'Slack', letter: 'S', color: 'bg-[#4A154B]',
    desc: 'Receive daily risk alerts and standup summaries in your channel.',
    action: 'Coming soon', available: false,
  },
];

const IntegrationsTab = ({ project, onNavigate }) => {
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await projectApi.exportJira(project.id, 'csv');
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a'); a.href = url;
      a.download = `${project.name || 'project'}-jira.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success('Exported to Jira CSV.');
    } catch { /* toasted globally */ }
    finally { setExporting(false); }
  };

  return (
    <Card title="Integrations & Exports" desc="Connect MindMesh to your existing tools or export your data.">
      <div className="divide-y divide-gray-100">
        {INTEGRATIONS.map((itg) => (
          <div key={itg.name} className="flex items-center justify-between py-4 first:pt-0">
            <div className="flex items-center gap-4">
              <div className={`h-11 w-11 ${itg.color} rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-sm`}>
                {itg.letter}
              </div>
              <div>
                <h3 className="font-semibold text-gray-800 text-sm">{itg.name}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{itg.desc}</p>
              </div>
            </div>
            {itg.available ? (
              <button
                onClick={itg.nav ? () => onNavigate(itg.nav) : handleExport}
                disabled={itg.name === 'Jira Export' && exporting}
                className="flex items-center gap-1.5 px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 disabled:opacity-60"
              >
                {itg.name === 'Jira Export' && exporting ? <Loader2 size={13} className="animate-spin" /> : <ChevronRight size={13} />}
                {itg.name === 'Jira Export' && exporting ? 'Exporting…' : itg.action}
              </button>
            ) : (
              <span className="text-xs text-gray-400 bg-gray-100 px-3 py-1.5 rounded-full font-medium">Coming soon</span>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
};

// ── Danger Tab ────────────────────────────────────────────────────────────────
const DangerTab = ({ project, isPM, fetchProjects, onNavigate }) => {
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const handleDelete = async () => {
    if (confirm !== project.name) return;
    setDeleting(true);
    try {
      await projectApi.deleteProject(project.id);
      await fetchProjects();
      toast.success('Project deleted.');
      onNavigate('dashboard');
    } catch {
      setDeleting(false); /* error toasted globally */
    }
  };

  if (!isPM) {
    return (
      <Card title="Danger Zone" desc="">
        <p className="text-sm text-gray-500">Only the Project Manager can delete this project.</p>
      </Card>
    );
  }

  return (
    <div className="border border-red-200 rounded-xl overflow-hidden bg-white">
      <div className="px-6 py-4 border-b border-red-100 bg-red-50/60 flex items-center gap-2 text-red-800">
        <AlertTriangle size={16} /> <h2 className="font-bold text-sm">Danger Zone</h2>
      </div>
      <div className="p-6">
        <h3 className="text-sm font-bold text-gray-900 mb-1">Delete Project</h3>
        <p className="text-sm text-gray-500 mb-5">
          Permanently deletes <span className="font-semibold">{project.name}</span> — all sprints, epics, stories, tasks, and meeting data will be erased. This <span className="font-semibold text-red-600">cannot be undone</span>.
        </p>
        <label className="block text-xs font-medium text-gray-600 mb-1.5">
          Type <span className="font-mono font-bold text-gray-800">{project.name}</span> to confirm
        </label>
        <input
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder={project.name}
          className="w-full max-w-sm px-3 py-2.5 border border-gray-300 rounded-lg text-sm font-mono focus:border-red-400 outline-none mb-4"
        />
        <button
          onClick={handleDelete}
          disabled={confirm !== project.name || deleting}
          className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
          {deleting ? 'Deleting…' : 'Delete Project'}
        </button>
        <p className="text-xs text-gray-400 mt-3">All team members will lose access immediately.</p>
      </div>
    </div>
  );
};

// ── Shared components ─────────────────────────────────────────────────────────
const Card = ({ title, desc, children, action }) => (
  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
    <div className="flex items-start justify-between mb-5">
      <div>
        <h2 className="font-bold text-gray-900 text-base">{title}</h2>
        {desc && <p className="text-sm text-gray-500 mt-0.5">{desc}</p>}
      </div>
      {action}
    </div>
    {children}
  </div>
);

const Field = ({ label, children }) => (
  <div className="mb-4">
    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">{label}</label>
    {children}
  </div>
);

const Row = ({ label, children }) => (
  <div className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
    <span className="text-gray-500 text-sm">{label}</span>
    {children}
  </div>
);

export default HomeProjectSettings;
