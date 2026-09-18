import React, { useState, useEffect } from 'react';
import {
  User, Lock, Bell, Plug, ShieldAlert, Save, CheckCircle, AlertCircle,
  Mail, LogOut, Trash2, Eye, EyeOff, Check, Monitor, Activity,
} from 'lucide-react';
import Sidebar from './Sidebar';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { toast } from '../lib/toast';
import { NOTIF_TYPES } from '../lib/settings';

const SECTIONS = [
  { id: 'profile',       label: 'Profile',        icon: User },
  { id: 'security',      label: 'Account & Security', icon: Lock },
  { id: 'notifications', label: 'Notifications',  icon: Bell },
  { id: 'integrations',  label: 'Integrations',   icon: Plug },
  { id: 'danger',        label: 'Danger Zone',    icon: ShieldAlert },
];

const getInitials = (name = '') =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'U';

const Toggle = ({ checked, onChange }) => (
  <button
    onClick={() => onChange(!checked)}
    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${checked ? 'bg-brand-blue' : 'bg-neutral-300'}`}
  >
    <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
  </button>
);

const Settings = ({ onNavigate }) => {
  const { user, updateProfile, changePassword, logout, deleteAccount } = useAuth();
  const { notifPrefs, updateNotifPref } = useNotifications();

  const [section, setSection] = useState('profile');

  return (
    <div className="flex min-h-screen bg-[#F4F5F7] font-sans">
      <Sidebar activePage="settings" onNavigate={onNavigate} />

      <div className="flex-1 ml-64 p-8 overflow-y-auto h-screen">
        <div className="mb-8 border-b border-neutral-200 pb-4">
          <h1 className="text-2xl font-bold text-neutral-900">Settings</h1>
          <p className="text-neutral-500 mt-1">Manage your account, security, and preferences.</p>
        </div>

        <div className="flex gap-8 max-w-5xl">
          {/* Section nav */}
          <aside className="w-56 shrink-0">
            <nav className="flex flex-col gap-1">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSection(s.id)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                    section === s.id
                      ? (s.id === 'danger' ? 'bg-red-50 text-red-700' : 'bg-brand-blue/10 text-brand-blue')
                      : 'text-neutral-600 hover:bg-neutral-100'
                  }`}
                >
                  <s.icon size={18} />
                  {s.label}
                </button>
              ))}
            </nav>
          </aside>

          {/* Section content */}
          <main className="flex-1 min-w-0 pb-16">
            {section === 'profile'       && <ProfileSection user={user} updateProfile={updateProfile} />}
            {section === 'security'      && <SecuritySection changePassword={changePassword} logout={logout} onNavigate={onNavigate} />}
            {section === 'notifications' && <NotificationsSection prefs={notifPrefs} update={updateNotifPref} />}
            {section === 'integrations'  && <IntegrationsSection />}
            {section === 'danger'        && <DangerSection deleteAccount={deleteAccount} onNavigate={onNavigate} />}
          </main>
        </div>
      </div>
    </div>
  );
};

// ─── Profile ──────────────────────────────────────────────────────────────────
const ProfileSection = ({ user, updateProfile }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail]       = useState('');
  const [busy, setBusy]         = useState(false);

  useEffect(() => {
    setFullName(user?.fullName ?? user?.name ?? '');
    setEmail(user?.email ?? '');
  }, [user]);

  const save = async () => {
    if (!fullName.trim()) { toast.error('Full name is required.'); return; }
    setBusy(true);
    try {
      await updateProfile({ fullName: fullName.trim(), email: email.trim() });
      toast.success('Profile updated.');
    } catch {
      /* error toasted globally */
    } finally { setBusy(false); }
  };

  const memberSince = user?.created_at ? new Date(user.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '—';

  return (
    <Card title="My Profile" desc="Your personal information across MindMesh.">
      <div className="flex items-center gap-5 mb-8">
        <div className="h-20 w-20 rounded-full bg-brand-purple text-white flex items-center justify-center text-2xl font-bold shadow-md">
          {getInitials(fullName)}
        </div>
        <div>
          <p className="font-bold text-neutral-900">{fullName || 'Your name'}</p>
          <p className="text-sm text-neutral-500">{email}</p>
          <p className="text-xs text-neutral-400 mt-1">Member since {memberSince}</p>
        </div>
      </div>

      <Field label="Full Name">
        <div className="relative">
          <User size={16} className="absolute left-3 top-3 text-neutral-400" />
          <input value={fullName} onChange={(e) => setFullName(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-neutral-300 rounded-lg text-sm focus:border-brand-blue outline-none" />
        </div>
      </Field>
      <Field label="Email Address">
        <div className="relative">
          <Mail size={16} className="absolute left-3 top-3 text-neutral-400" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-neutral-300 rounded-lg text-sm focus:border-brand-blue outline-none" />
        </div>
      </Field>

      <div className="flex justify-end pt-2">
        <button onClick={save} disabled={busy}
          className="flex items-center gap-2 px-5 py-2.5 bg-brand-blue hover:bg-brand-darkBlue text-white font-bold rounded-lg shadow-sm disabled:opacity-60">
          <Save size={16} /> {busy ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </Card>
  );
};

// ─── Security ─────────────────────────────────────────────────────────────────
const SecuritySection = ({ changePassword, logout, onNavigate }) => {
  const [cur, setCur]   = useState('');
  const [nw, setNw]     = useState('');
  const [conf, setConf] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (nw.length < 8)  { toast.error('New password must be at least 8 characters.'); return; }
    if (nw !== conf)    { toast.error('New passwords do not match.'); return; }
    setBusy(true);
    try {
      await changePassword({ currentPassword: cur, newPassword: nw });
      toast.success('Password updated successfully.');
      setCur(''); setNw(''); setConf('');
    } catch {
      /* error toasted globally */
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <Card title="Change Password" desc="If you signed up with Google or GitHub, your account has no password.">
        <Field label="Current Password">
          <div className="relative">
            <input type={show ? 'text' : 'password'} value={cur} onChange={(e) => setCur(e.target.value)}
              className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg text-sm focus:border-brand-blue outline-none" />
          </div>
        </Field>
        <Field label="New Password">
          <div className="relative">
            <input type={show ? 'text' : 'password'} value={nw} onChange={(e) => setNw(e.target.value)}
              className="w-full px-4 py-2.5 pr-10 border border-neutral-300 rounded-lg text-sm focus:border-brand-blue outline-none" />
            <button onClick={() => setShow(!show)} className="absolute right-3 top-3 text-neutral-400 hover:text-neutral-600">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </Field>
        <Field label="Confirm New Password">
          <input type={show ? 'text' : 'password'} value={conf} onChange={(e) => setConf(e.target.value)}
            className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg text-sm focus:border-brand-blue outline-none" />
        </Field>
        <div className="flex justify-end pt-2">
          <button onClick={submit} disabled={busy || !cur || !nw}
            className="flex items-center gap-2 px-5 py-2.5 bg-brand-blue hover:bg-brand-darkBlue text-white font-bold rounded-lg shadow-sm disabled:opacity-60">
            <Lock size={16} /> {busy ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </Card>

      <Card title="Active Session" desc="You're signed in on this device.">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={logout}
            className="flex items-center gap-2 px-4 py-2.5 border border-neutral-300 text-neutral-700 font-medium rounded-lg hover:bg-neutral-50">
            <LogOut size={16} /> Sign out
          </button>
          <button onClick={() => onNavigate('home-sessions')}
            className="flex items-center gap-2 px-4 py-2.5 text-brand-blue font-medium rounded-lg hover:bg-brand-blue/5">
            <Monitor size={16} /> View session details →
          </button>
        </div>
      </Card>

      <Card title="System Health" desc="Live status of the database, AI agents, and services powering MindMesh.">
        <button onClick={() => onNavigate('home-health')}
          className="flex items-center gap-2 px-4 py-2.5 border border-neutral-300 text-neutral-700 font-medium rounded-lg hover:bg-neutral-50">
          <Activity size={16} /> Open System Health
        </button>
      </Card>
    </div>
  );
};

// ─── Notifications ────────────────────────────────────────────────────────────
const NotificationsSection = ({ prefs, update }) => (
  <Card title="Notifications" desc="Choose which notifications appear in your bell.">
    <div className="divide-y divide-neutral-100">
      {NOTIF_TYPES.map((t) => (
        <div key={t.key} className="flex items-center justify-between py-4">
          <div className="pr-6">
            <p className="text-sm font-semibold text-neutral-900">{t.label}</p>
            <p className="text-xs text-neutral-500 mt-0.5">{t.desc}</p>
          </div>
          <Toggle checked={prefs[t.key] !== false} onChange={(v) => update(t.key, v)} />
        </div>
      ))}
    </div>
    <p className="text-xs text-neutral-400 mt-4 flex items-center gap-1.5">
      <Check size={13} className="text-green-500" /> Preferences are saved automatically and applied instantly.
    </p>
  </Card>
);

// ─── Integrations ─────────────────────────────────────────────────────────────
const INTEGRATIONS = [
  { name: 'Atlassian Jira', letter: 'J', color: 'bg-[#0052CC]', desc: 'Export sprints & stories to a Jira board.' },
  { name: 'GitHub',         letter: 'G', color: 'bg-neutral-900', desc: 'Link commits and PRs to tasks for velocity tracking.' },
  { name: 'Slack',          letter: 'S', color: 'bg-[#4A154B]', desc: 'Receive daily risk alerts in your channel.' },
];

const IntegrationsSection = () => (
  <Card title="Integrations" desc="Connect MindMesh to the tools your team already uses.">
    <div className="divide-y divide-neutral-100">
      {INTEGRATIONS.map((i) => (
        <div key={i.name} className="flex items-center justify-between py-4">
          <div className="flex items-center gap-4">
            <div className={`h-11 w-11 ${i.color} rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm`}>
              {i.letter}
            </div>
            <div>
              <h3 className="font-bold text-neutral-900">{i.name}</h3>
              <p className="text-sm text-neutral-500">{i.desc}</p>
            </div>
          </div>
          <span className="text-xs font-medium text-neutral-400 bg-neutral-100 px-3 py-1.5 rounded-full">Coming soon</span>
        </div>
      ))}
    </div>
  </Card>
);

// ─── Danger Zone ──────────────────────────────────────────────────────────────
const DangerSection = ({ deleteAccount, onNavigate }) => {
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy]       = useState(false);

  const remove = async () => {
    if (confirm !== 'DELETE') return;
    setBusy(true);
    try {
      await deleteAccount();
      onNavigate('landing');
    } catch {
      setBusy(false); /* error toasted globally */
    }
  };

  return (
    <div className="border border-red-200 rounded-xl overflow-hidden bg-white">
      <div className="px-6 py-4 border-b border-red-100 bg-red-50/60 flex items-center gap-2 text-red-800">
        <ShieldAlert size={18} /> <h2 className="font-bold">Danger Zone</h2>
      </div>
      <div className="p-6">
        <h3 className="text-sm font-bold text-neutral-900">Delete Account</h3>
        <p className="text-sm text-neutral-500 mt-1 mb-4">
          Permanently deletes your account and every project you own. This <span className="font-semibold">cannot be undone</span>.
        </p>
        <label className="block text-xs font-medium text-neutral-600 mb-1">Type <span className="font-mono font-bold">DELETE</span> to confirm</label>
        <input
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="DELETE"
          className="w-full max-w-xs px-4 py-2.5 border border-neutral-300 rounded-lg text-sm focus:border-red-500 outline-none mb-4 font-mono"
        />
        <div>
          <button
            onClick={remove}
            disabled={confirm !== 'DELETE' || busy}
            className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 size={16} /> {busy ? 'Deleting…' : 'Delete My Account'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Shared bits ──────────────────────────────────────────────────────────────
const Card = ({ title, desc, children }) => (
  <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6">
    <div className="mb-5">
      <h2 className="font-bold text-neutral-900">{title}</h2>
      {desc && <p className="text-sm text-neutral-500 mt-0.5">{desc}</p>}
    </div>
    {children}
  </div>
);

const Field = ({ label, children }) => (
  <div className="mb-4">
    <label className="block text-xs font-bold text-neutral-500 uppercase mb-1.5">{label}</label>
    {children}
  </div>
);


export default Settings;
