import React, { useState, useEffect } from 'react';
import { Check, Minus, Shield, Users, Crown, Code } from 'lucide-react';
import { useProject } from '../context/ProjectContext';
import { getProjectMembers } from '../api/projectApi';

// Mirrors the real backend enforcement (req.projectRole !== 'PM' checks across
// project / sprint / epic / task / meeting controllers). PM = full control,
// developer = contribute to the backlog but no structural/admin changes.
const CAPABILITIES = [
  { module: 'Project settings (rename, delete)',     pm: true,  dev: false },
  { module: 'Members & roles (invite, assign role)',  pm: true,  dev: false },
  { module: 'AI plan generation (sprints)',           pm: true,  dev: false },
  { module: 'Sprints (create, edit, delete)',         pm: true,  dev: false },
  { module: 'Epics (create, edit)',                   pm: true,  dev: false },
  { module: 'Meeting drafts (approve into backlog)',  pm: true,  dev: false },
  { module: 'Delete tasks',                           pm: true,  dev: false },
  { module: 'Tasks (create, edit, move on board)',    pm: true,  dev: true  },
  { module: 'Upload meeting audio / transcripts',     pm: true,  dev: true  },
  { module: 'View WBS, roadmap & analytics',          pm: true,  dev: true  },
];

const Cell = ({ allowed }) =>
  allowed ? (
    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100 text-green-600"><Check size={15} /></span>
  ) : (
    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 text-gray-400"><Minus size={15} /></span>
  );

const HomeRBACForm = ({ onNavigate }) => {
  const { activeProject } = useProject();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeProject?.id) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await getProjectMembers(activeProject.id);
        if (!cancelled) setMembers(data.data ?? []);
      } catch {
        if (!cancelled) setMembers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [activeProject?.id]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center shadow-sm">
        <button onClick={() => onNavigate('project-settings')} className="text-gray-500 hover:text-indigo-600 font-medium flex items-center gap-1 text-sm mr-4">← Project Settings</button>
        <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Shield size={20} className="text-indigo-600" /> Roles & Permissions</h1>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-6 mt-4 space-y-6">
        {/* Permission matrix */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-800">What each role can do</h2>
            <p className="text-sm text-gray-500 mt-0.5">MindMesh uses two fixed roles, enforced on the server for every request.</p>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="p-4 font-bold text-gray-700">Capability</th>
                <th className="p-4 font-bold text-gray-700 text-center w-40">
                  <span className="inline-flex items-center gap-1.5 text-indigo-700"><Crown size={14} /> Project Manager</span>
                </th>
                <th className="p-4 font-bold text-gray-700 text-center w-32">
                  <span className="inline-flex items-center gap-1.5 text-gray-600"><Code size={14} /> Developer</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {CAPABILITIES.map((c) => (
                <tr key={c.module} className="hover:bg-gray-50">
                  <td className="p-4 font-medium text-gray-800">{c.module}</td>
                  <td className="p-4 text-center"><Cell allowed={c.pm} /></td>
                  <td className="p-4 text-center"><Cell allowed={c.dev} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Real member roles */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
            <Users size={18} className="text-gray-500" />
            <h2 className="text-lg font-bold text-gray-800">Members of {activeProject?.name || 'this project'}</h2>
          </div>
          {!activeProject ? (
            <p className="p-6 text-sm text-gray-500">Select a project to view its members.</p>
          ) : loading ? (
            <p className="p-6 text-sm text-gray-500">Loading members…</p>
          ) : members.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">No members found.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {members.map((m) => {
                const isPM = m.role === 'PM';
                return (
                  <li key={m.user_id} className="px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">
                        {(m.name || m.full_name || '?').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-800">{m.name || m.full_name}</p>
                        {m.email && <p className="text-xs text-gray-500">{m.email}</p>}
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${
                      isPM ? 'text-indigo-700 bg-indigo-50 border-indigo-200' : 'text-gray-600 bg-gray-50 border-gray-200'}`}>
                      {isPM ? <Crown size={12} /> : <Code size={12} />} {isPM ? 'Project Manager' : 'Developer'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="px-6 py-3 text-xs text-gray-400 border-t border-gray-100">
            Only a Project Manager can change roles. Open the Members panel in Project Settings to reassign.
          </p>
        </div>
      </main>
    </div>
  );
};

export default HomeRBACForm;
