import { state, el, isAuthenticated, isAdmin } from '../state.js';
import { clean, escapeHTML, getInitials, setStatus } from '../utils.js';
import { fetchCareerHistory, fetchPendingRequests, fetchActiveVisitors } from '../api.js';

export function openLogin() {
  el.emailStepForm.hidden = false;
  el.otpStepForm.hidden = true;
  setStatus(el.emailStatus);
  setStatus(el.otpStatus);
  el.loginEmailInput.value = '';
  el.loginModal.showModal();
  el.loginEmailInput.focus();
}

export function syncRegisterFieldVisibility() {
  const isStudent = el.regRoleType.value === 'student';
  const isCustom = el.regVisitDuration.value === 'custom';
  el.studentRegFields.hidden = !isStudent;
  el.visitorRegFields.hidden = isStudent;
  el.regBatch.required = isStudent;
  el.customExpiryGroup.hidden = isStudent || !isCustom;
  el.regCustomExpiry.required = !isStudent && isCustom;
}

export function openRegisterModal() {
  el.registerForm.reset();
  el.regVisitDuration.value = '7';
  syncRegisterFieldVisibility();
  setStatus(el.registerStatus);
  el.registerModal.showModal();
  el.regName.focus();
}

export function openEditModal(targetProfile = state.myProfile) {
  if (!targetProfile) return;
  const isOwn = state.myProfile && String(targetProfile.id) === String(state.myProfile.id);
  if (!isOwn && !isAdmin()) return;

  state.editingTarget = targetProfile;
  el.editTitle.textContent = isOwn ? 'Edit my profile' : `Edit ${clean(targetProfile.name) || 'alumnus'}`;
  el.editSubtitle.textContent = isOwn
    ? 'Your current details are pre-filled below. Change what you need and save.'
    : 'Update this alumnus record and save changes.';
  el.editCompany.value = targetProfile.company || '';
  el.editRole.value = targetProfile.role || '';
  el.editCity.value = targetProfile.city || '';
  el.editNumber.value = targetProfile.number || '';
  el.editLinkedin.value = targetProfile.linkedin || '';
  el.editBirthday.value = targetProfile.birthday || '';
  setStatus(el.editStatus);
  el.editModal.showModal();
}

export function openAddModal() {
  if (!isAdmin()) return;
  el.addForm.reset();
  setStatus(el.addStatus);
  el.addModal.showModal();
  el.addName.focus();
}

export function resetExpForm() {
  state.editingHistoryStep = null;
  el.addExperienceForm.reset();
  el.expFormTitle.textContent = '+ Add Previous Role';
  el.savePastExpBtn.textContent = 'Add to Timeline';
  el.cancelEditExpBtn.hidden = true;
  setStatus(el.pastExpStatus);
}

export async function openProfileModal(alumniId) {
  const person = state.alumni.find(a => String(a.id) === String(alumniId));
  if (!person) return;
  state.activeProfileId = person.id;
  resetExpForm();

  const userEmail = String(state.session?.user?.email || '').toLowerCase();
  const isFacultyOrAdmin =
    Boolean(state.myProfile?.is_admin) ||
    userEmail.endsWith('@iitd.ac.in') ||
    ['souvikganguly125@gmail.com', 'msc.economics.iitd@gmail.com'].includes(userEmail);

  const isOwnProfile = Boolean(state.myProfile && person.id === state.myProfile.id);
  const canManageHistory = isOwnProfile || isFacultyOrAdmin;
  el.addExperienceForm.hidden = !canManageHistory;

  el.pmAvatar.textContent = getInitials(person.name);
  el.pmName.textContent = person.name || 'Alumnus';
  el.pmBatch.textContent = person.batch ? `Batch of ${person.batch}` : 'IIT Delhi Economics';

  const metaItems = [
    person.company ? `<div><strong>Current Org:</strong> ${escapeHTML(person.company)}</div>` : '',
    person.role ? `<div><strong>Current Role:</strong> ${escapeHTML(person.role)}</div>` : '',
    person.city ? `<div><strong>Current City:</strong> ${escapeHTML(person.city)}</div>` : '',
    isAuthenticated() && person.number ? `<div><strong>Phone:</strong> ${escapeHTML(person.number)}</div>` : '',
    isAuthenticated() && person.email ? `<div><strong>Email:</strong> ${escapeHTML(person.email)}</div>` : ''
  ].filter(Boolean);
  el.pmMeta.innerHTML = metaItems.join('') || '<div>Details not listed</div>';

  el.pmTimeline.innerHTML = '<p style="color:#64748b;font-size:.88rem;">Loading career track...</p>';
  el.profileModal.showModal();

  const { data } = await fetchCareerHistory(person.id);
  let steps = data || [];

  if (!steps.length && (person.company || person.role)) {
    steps = [{ id: null, new_company: person.company, new_role: person.role, changed_at: null, ended_at: null }];
  }
  state.activeSteps = steps;

  if (!steps.length) {
    el.pmTimeline.innerHTML = '<p style="color:#64748b;font-size:.88rem;">No career history recorded yet.</p>';
    return;
  }

  const fmtMonth = iso => new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  el.pmTimeline.innerHTML = `<div class="career-track">${steps.map((step, index) => {
    const isCurrent = index === 0;
    const isOrigin = index === steps.length - 1 && steps.length > 1;
    const startStr = step.changed_at ? fmtMonth(step.changed_at) : '';
    const endStr = step.ended_at ? fmtMonth(step.ended_at) : '';

    let dateLabel = 'Earlier';
    if (isCurrent) {
      dateLabel = startStr ? `${startStr} – Present` : 'Present';
    } else if (startStr && endStr) {
      dateLabel = `${startStr} – ${endStr}`;
    } else if (startStr) {
      dateLabel = startStr;
    }

    const editBtn = canManageHistory
      ? ` <button type="button" data-edit-history="${index}" style="margin-left:8px;border:none;background:none;color:#1d4ed8;font-size:.75rem;cursor:pointer;text-decoration:underline;">Edit</button>`
      : '';
    const deleteBtn = canManageHistory && !isCurrent && step.id
      ? ` <button type="button" data-del-history="${escapeHTML(step.id)}" style="margin-left:6px;border:none;background:none;color:#b91c1c;font-size:.75rem;cursor:pointer;text-decoration:underline;">Remove</button>`
      : '';

    return `
      <div class="career-node ${isCurrent ? 'current' : ''} ${isOrigin ? 'origin' : ''}">
        <div class="career-role">${escapeHTML(step.new_role || 'Role not specified')}</div>
        <div class="career-company">🏢 ${escapeHTML(step.new_company || 'Organisation not specified')}</div>
        <span class="career-date">${escapeHTML(dateLabel)}</span>${editBtn}${deleteBtn}
      </div>`;
  }).join('')}</div>`;
}

export async function refreshPendingEmails() {
  el.pendingEmailsList.innerHTML = '<span style="color:#64748b;">Checking registration requests...</span>';
  el.authorizeAllPendingBtn.hidden = true;

  const { data, error } = await fetchPendingRequests();
  if (error) {
    el.pendingEmailsList.innerHTML = `<span style="color:#b91c1c;">${escapeHTML(error.message)}</span>`;
    return;
  }

  state.pendingEmailRows = data || [];
  if (!state.pendingEmailRows.length) {
    el.pendingEmailsList.innerHTML = '<span style="color:#15803d;">✓ No pending registration requests!</span>';
    return;
  }

  el.pendingEmailsList.innerHTML = state.pendingEmailRows.map(row => {
    const isVisitorReq = row.request_type !== 'student';
    const typeTag = !isVisitorReq
      ? `<span style="background:#dbeafe;color:#1e40af;padding:1px 6px;border-radius:4px;font-size:.72rem;font-weight:700;">Student (${escapeHTML(row.batch || '')})</span>`
      : `<span style="background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:4px;font-size:.72rem;font-weight:700;">Visitor</span>`;
    const expiryDateVal = row.expires_at ? escapeHTML(String(row.expires_at).slice(0, 10)) : '';
    const expiryControl = isVisitorReq
      ? `<input type="date" data-expiry-input="${escapeHTML(row.id)}" value="${expiryDateVal}" aria-label="Access expiry date for ${escapeHTML(row.name || row.email)}" style="padding:3px 6px;border:1px solid #cbd5e1;border-radius:6px;font-size:.75rem;">`
      : '';
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 4px; border-bottom:1px solid #e2e8f0;">
        <div>
          <div style="font-weight:600; color:#0f172a;">${escapeHTML(row.name)} ${typeTag}</div>
          <div style="font-size:.8rem; color:#475569;">${escapeHTML(row.email)}</div>
          ${row.company || row.role || row.city ? `<div style="font-size:.76rem; color:#64748b;">${escapeHTML([row.role, row.company, row.city].filter(Boolean).join(' • '))}</div>` : ''}
        </div>
        <div style="display:flex; flex-wrap:wrap; justify-content:flex-end; align-items:center; gap:6px;">
          ${expiryControl}
          <button type="button" class="btn-auth" data-approve-req="${escapeHTML(row.id)}" style="padding:4px 10px; font-size:.78rem;">Approve</button>
          <button type="button" class="btn-auth secondary" data-reject-req="${escapeHTML(row.id)}" style="padding:4px 8px; font-size:.78rem;">✕</button>
        </div>
      </div>`;
  }).join('');
}

export async function refreshActiveVisitors() {
  el.activeVisitorsList.innerHTML = '<span style="color:#64748b;">Loading active visitors...</span>';
  const { data, error } = await fetchActiveVisitors();
  if (error) {
    el.activeVisitorsList.innerHTML = `<span style="color:#b91c1c;">${escapeHTML(error.message)}</span>`;
    return;
  }
  const visitors = data || [];
  if (!visitors.length) {
    el.activeVisitorsList.innerHTML = '<span style="color:#64748b;">No active visitor accounts.</span>';
    return;
  }
  el.activeVisitorsList.innerHTML = visitors.map(v => {
    const expiryText = v.expires_at
      ? `Expires: ${new Date(v.expires_at).toLocaleDateString('en-IN')}`
      : 'No expiry set';
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:5px 4px; border-bottom:1px solid #e2e8f0;">
        <div>
          <div style="color:#0f172a; font-weight:500;">${escapeHTML(v.email)}</div>
          <div style="color:#64748b; font-size:.75rem;">${escapeHTML(expiryText)}</div>
        </div>
        <button type="button" class="btn-auth secondary" data-revoke-visitor="${escapeHTML(v.user_id)}" style="padding:3px 9px; font-size:.76rem; color:#b91c1c;">
          Revoke
        </button>
      </div>`;
  }).join('');
}
