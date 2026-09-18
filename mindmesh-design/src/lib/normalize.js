// Backend returns snake_case (user_id, full_name, project_id …).
// Components expect .id / .fullName / .name. Normalize at the boundary so
// existing component code keeps working without touching every file.

export const normalizeUser = (u) => {
  if (!u) return u;
  const fullName = u.fullName ?? u.full_name ?? u.name ?? '';
  return { ...u, id: u.id ?? u.user_id, fullName, name: fullName };
};

export const normalizeProject = (p) => {
  if (!p) return p;
  return { ...p, id: p.id ?? p.project_id };
};

export const normalizeMember = (m) => {
  if (!m) return m;
  const fullName = m.fullName ?? m.full_name ?? m.name ?? '';
  return {
    ...m,
    id: m.id ?? m.user_id ?? m.member_id,
    user_id: m.user_id ?? m.id,
    fullName,
    name: fullName,
  };
};

export const normalizeList = (arr, fn) => (Array.isArray(arr) ? arr.map(fn) : []);
