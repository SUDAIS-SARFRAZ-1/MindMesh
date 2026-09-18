import React, { createContext, useContext, useState, useCallback } from 'react';
import * as projectApi from '../api/projectApi';
import { normalizeProject, normalizeList } from '../lib/normalize';
import { joinProjectRoom, leaveProjectRoom } from '../lib/socket';

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const [projects, setProjects]               = useState([]);
  const [activeProject, setActiveProject]     = useState(null);
  const [loadingProjects, setLoadingProjects]  = useState(false);
  const [activeMeeting, setActiveMeeting]      = useState(null); // currently viewed meeting

  const fetchProjects = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const { data } = await projectApi.getMyProjects();
      setProjects(normalizeList(data.data, normalizeProject));
    } catch {
      setProjects([]);
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const createProject = useCallback(async (name, description) => {
    const { data } = await projectApi.createProject(name, description);
    const created = normalizeProject(data.data);
    setProjects((prev) => [created, ...prev]);
    return created;
  }, []);

  const joinProject = useCallback(async (code) => {
    const { data } = await projectApi.joinByCode(code);
    await fetchProjects();
    return normalizeProject(data.data);
  }, [fetchProjects]);

  const selectProject = useCallback((project) => {
    const next = normalizeProject(project);
    // Swap socket rooms when changing the active project
    setActiveProject((prev) => {
      if (prev?.id && prev.id !== next?.id) leaveProjectRoom(prev.id);
      if (next?.id) joinProjectRoom(next.id);
      return next;
    });
    setActiveMeeting(null); // reset meeting when switching projects
  }, []);

  const selectMeeting = useCallback((meeting) => {
    setActiveMeeting(meeting);
  }, []);

  const updateActiveMeeting = useCallback((updater) => {
    setActiveMeeting((prev) => (prev ? updater(prev) : prev));
  }, []);

  return (
    <ProjectContext.Provider value={{
      projects,
      activeProject,
      loadingProjects,
      activeMeeting,
      fetchProjects,
      createProject,
      joinProject,
      selectProject,
      selectMeeting,
      updateActiveMeeting,
    }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used inside ProjectProvider');
  return ctx;
}
