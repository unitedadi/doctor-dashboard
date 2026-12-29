// Only a response from the authenticated backend may select a clinical identity.
export function doctorWorkspaceAccount(workspace) {
  if (!workspace || typeof workspace.doctor_id !== 'string' || !workspace.doctor_id.trim()
      || typeof workspace.name !== 'string' || !workspace.name.trim()) {
    throw new Error('doctor_workspace_not_linked');
  }
  const doctorId = workspace.doctor_id.trim();
  return { accountId: doctorId, doctorId, profile: {
    name: workspace.name, email: workspace.email || '', title: 'Physician',
    initials: workspace.name.replace(/^Dr\.?\s*/i, '').split(/\s+/).map(s => s[0]).slice(0,2).join(''), license: '',
  }};
}
