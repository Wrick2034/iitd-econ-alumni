import { db } from './config.js';
import { state, el, isAdmin } from './state.js';
import { clean, escapeHTML, getSafeURL, debounce, setStatus } from './utils.js';
import {
  fetchSessionAndDirectory,
  sendOtp,
  verifyOtp,
  signOut,
  submitAccessRequest,
  updateAlumni,
  addAlumni,
  deleteAlumniById,
  insertCareerHistory,
  updateCareerHistory,
  deleteCareerHistory,
  approveRequest,
  rejectRequest,
  revokeVisitor,
  authorizeEmails
} from './api.js';
import {
  renderAuthBar,
  renderBatchPills,
  populateCompanySelect,
  renderTopCompanies,
  renderCards,
  revealContact
} from './ui/directory.js';
import { renderAlumniMap } from './ui/map.js';
import {
  openLogin,
  syncRegisterFieldVisibility,
  openRegisterModal,
  openEditModal,
  openAddModal,
  resetExpForm,
  openProfileModal,
  refreshPendingEmails,
  refreshActiveVisitors
} from './ui/modals.js';

async function loadDirectory() {
  if (!db) {
    el.stats.textContent = 'Unable to load alumni';
    el.directory.innerHTML = `<p class="empty-state" role="alert">Supabase isn't configured. Check
      <code>SUPABASE_URL</code> and that the supabase-js script loaded.</p>`;
    return;
  }

  try {
    const { session, myProfile, alumni } = await fetchSessionAndDirectory();
    state.session = session;
    state.knownUserId = session?.user?.id ?? null;
    state.myProfile = myProfile;
    state.alumni = alumni;

    renderAuthBar(openRegisterModal, () => {
      setStatus(el.adminAuthStatus);
      el.adminAuthModal.showModal();
      refreshPendingEmails();
      refreshActiveVisitors();
    });
    renderBatchPills();
    populateCompanySelect();
    renderTopCompanies();
    renderCards();
  } catch (error) {
    console.error('Unable to load alumni directory:', error);
    el.stats.textContent = 'Unable to load alumni';
    el.directory.innerHTML = `<p class="empty-state" role="alert">Could not load the directory: ${escapeHTML(error.message)}</p>`;
  }
}

/* ---------- Map / Grid View Toggles ---------- */
el.viewMapBtn.addEventListener('click', () => {
  el.alumniMapSection.hidden = false;
  el.directory.hidden = true;
  el.viewMapBtn.classList.remove('secondary');
  el.viewGridBtn.classList.add('secondary');
  renderAlumniMap();
});

el.viewGridBtn.addEventListener('click', () => {
  el.alumniMapSection.hidden = true;
  el.directory.hidden = false;
  el.viewGridBtn.classList.remove('secondary');
  el.viewMapBtn.classList.add('secondary');
});

el.alumniMapSection.addEventListener('click', event => {
  const profileLink = event.target.closest('[data-view-profile]');
  if (!profileLink) return;
  event.preventDefault();
  openProfileModal(profileLink.dataset.viewProfile);
});

/* ---------- Dialog Backdrop Close ---------- */
[el.loginModal, el.editModal, el.addModal, el.profileModal, el.adminAuthModal, el.registerModal].forEach(dialog =>
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); })
);
el.closeProfileBtn.addEventListener('click', () => el.profileModal.close());
el.closeAdminAuthBtn.addEventListener('click', () => el.adminAuthModal.close());
el.closeLoginBtn1.addEventListener('click', () => el.loginModal.close());
el.closeAddBtn.addEventListener('click', () => el.addModal.close());
el.closeEditBtn.addEventListener('click', () => {
  state.editingTarget = null;
  el.editModal.close();
});
['closeRegisterBtn', 'cancelRegisterBtn'].forEach(id => {
  document.getElementById(id).addEventListener('click', () => el.registerModal.close());
});

/* ---------- Register Modal Events ---------- */
el.regRoleType.addEventListener('change', syncRegisterFieldVisibility);
el.regVisitDuration.addEventListener('change', syncRegisterFieldVisibility);

el.registerForm.addEventListener('submit', async event => {
  event.preventDefault();
  const isStudent = el.regRoleType.value === 'student';

  let expiresAt = null;
  if (!isStudent) {
    if (el.regVisitDuration.value === 'custom' && el.regCustomExpiry.value) {
      expiresAt = new Date(`${el.regCustomExpiry.value}T23:59:59+05:30`).toISOString();
    } else {
      const days = Number(el.regVisitDuration.value) || 7;
      expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    }
  }

  el.submitRegisterBtn.disabled = true;
  setStatus(el.registerStatus, 'Submitting request...');

  const { error } = await submitAccessRequest({
    request_type: el.regRoleType.value,
    name: el.regName.value.trim(),
    email: el.regEmail.value.trim().toLowerCase(),
    batch: isStudent ? el.regBatch.value.trim() : null,
    company: isStudent ? el.regCompany.value.trim() : null,
    role: isStudent ? el.regRole.value.trim() : null,
    city: isStudent ? el.regCity.value.trim() : null,
    number: isStudent ? el.regNumber.value.trim() : null,
    linkedin: isStudent ? el.regLinkedin.value.trim() : null,
    birthday: isStudent && el.regBirthday.value ? el.regBirthday.value : null,
    expires_at: expiresAt
  });

  el.submitRegisterBtn.disabled = false;
  if (error) {
    return setStatus(
      el.registerStatus,
      error.code === '23505' ? 'A pending request for this email already exists.' : error.message,
      'error'
    );
  }

  setStatus(el.registerStatus, '✓ Request submitted! An admin will review and authorize your email shortly.', 'success');
  setTimeout(() => el.registerModal.close(), 1800);
});

/* ---------- Career History Events ---------- */
el.cancelEditExpBtn.addEventListener('click', resetExpForm);

el.pmTimeline.addEventListener('click', async event => {
  const editBtn = event.target.closest('[data-edit-history]');
  if (editBtn) {
    const idx = Number(editBtn.dataset.editHistory);
    const step = state.activeSteps[idx];
    if (!step) return;

    state.editingHistoryStep = { ...step, isCurrent: idx === 0 };
    el.pastRoleInput.value = step.new_role || '';
    el.pastCompanyInput.value = step.new_company || '';
    el.pastDateInput.value = step.changed_at ? step.changed_at.slice(0, 7) : '';
    el.pastEndDateInput.value = step.ended_at ? step.ended_at.slice(0, 7) : '';

    el.expFormTitle.textContent = idx === 0 ? '✏️ Edit Current Role' : '✏️ Edit Past Role';
    el.savePastExpBtn.textContent = 'Save Changes';
    el.cancelEditExpBtn.hidden = false;
    setStatus(el.pastExpStatus);
    el.addExperienceForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  const delBtn = event.target.closest('[data-del-history]');
  if (!delBtn || !state.activeProfileId) return;
  delBtn.disabled = true;
  const { error } = await deleteCareerHistory(delBtn.dataset.delHistory);
  if (error) {
    delBtn.disabled = false;
    setStatus(el.pastExpStatus, error.message, 'error');
    return;
  }
  await openProfileModal(state.activeProfileId);
});

el.addExperienceForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!state.activeProfileId) return;

  const role = el.pastRoleInput.value.trim();
  const company = el.pastCompanyInput.value.trim();
  const monthVal = el.pastDateInput.value;
  const endMonthVal = el.pastEndDateInput.value;
  if (!role || !company || !monthVal) return;

  el.savePastExpBtn.disabled = true;
  setStatus(el.pastExpStatus, state.editingHistoryStep ? 'Saving changes...' : 'Adding to timeline...');

  const payload = {
    new_role: role,
    new_company: company,
    changed_at: `${monthVal}-01T00:00:00Z`,
    ended_at: endMonthVal ? `${endMonthVal}-01T00:00:00Z` : null
  };

  let error = null;
  if (state.editingHistoryStep) {
    if (state.editingHistoryStep.id) {
      const { data: updatedRows, error: updErr } = await updateCareerHistory(state.editingHistoryStep.id, payload);
      error = updErr;
      if (!error && (!updatedRows || updatedRows.length === 0)) {
        error = { message: 'Update was blocked by database permissions. Please check your RLS update policy.' };
      }
    } else {
      ({ error } = await insertCareerHistory({ alumni_id: state.activeProfileId, ...payload }));
    }

    if (!error && state.editingHistoryStep.isCurrent) {
      await updateAlumni(state.activeProfileId, { role, company, updated_at: new Date().toISOString() });
      await loadDirectory();
    }
  } else {
    ({ error } = await insertCareerHistory({ alumni_id: state.activeProfileId, ...payload }));
  }

  el.savePastExpBtn.disabled = false;
  if (error) return setStatus(el.pastExpStatus, error.message, 'error');
  await openProfileModal(state.activeProfileId);
});

/* ---------- Admin Authorization Events ---------- */
async function runAuthorization(emails) {
  setStatus(el.adminAuthStatus, 'Authorizing...');
  const { data: count, error } = await authorizeEmails(emails);
  if (error) {
    setStatus(el.adminAuthStatus, error.message, 'error');
    return false;
  }
  setStatus(el.adminAuthStatus, `✓ Authorized ${count} new email(s) for OTP login.`, 'success');
  await refreshPendingEmails();
  return true;
}

el.activeVisitorsList.addEventListener('click', async event => {
  const btn = event.target.closest('[data-revoke-visitor]');
  if (!btn) return;
  btn.disabled = true;
  setStatus(el.adminAuthStatus, 'Revoking visitor access...');
  const { error } = await revokeVisitor(btn.dataset.revokeVisitor);
  if (error) {
    btn.disabled = false;
    setStatus(el.adminAuthStatus, error.message, 'error');
    return;
  }
  setStatus(el.adminAuthStatus, '✓ Visitor access revoked.', 'success');
  await refreshActiveVisitors();
});

el.pendingEmailsList.addEventListener('click', async event => {
  const approveBtn = event.target.closest('[data-approve-req]');
  if (approveBtn) {
    const reqId = Number(approveBtn.dataset.approveReq);
    approveBtn.disabled = true;
    setStatus(el.adminAuthStatus, 'Approving & authorizing OTP...');

    const customVal = el.pendingEmailsList.querySelector(`[data-expiry-input="${CSS.escape(approveBtn.dataset.approveReq)}"]`)?.value;
    const customExpiresAt = customVal ? new Date(`${customVal}T23:59:59+05:30`).toISOString() : null;

    const { error } = await approveRequest(reqId, customExpiresAt);
    if (error) {
      setStatus(el.adminAuthStatus, error.message, 'error');
      approveBtn.disabled = false;
      return;
    }
    setStatus(el.adminAuthStatus, '✓ Approved & authorized for OTP login!', 'success');
    await refreshPendingEmails();
    await refreshActiveVisitors();
    await loadDirectory();
    return;
  }

  const rejectBtn = event.target.closest('[data-reject-req]');
  if (rejectBtn) {
    rejectBtn.disabled = true;
    const { error } = await rejectRequest(Number(rejectBtn.dataset.rejectReq));
    if (error) {
      setStatus(el.adminAuthStatus, error.message, 'error');
      rejectBtn.disabled = false;
      return;
    }
    await refreshPendingEmails();
  }
});

el.authorizeAllPendingBtn.addEventListener('click', async () => {
  el.authorizeAllPendingBtn.disabled = true;
  await runAuthorization(state.pendingEmailRows.map(r => r.email));
  el.authorizeAllPendingBtn.disabled = false;
});

el.manualAuthForm.addEventListener('submit', async event => {
  event.preventDefault();
  const emails = el.manualEmailsInput.value.split(/[\s,;]+/).map(e => e.trim()).filter(Boolean);
  if (!emails.length) return;
  el.submitManualAuthBtn.disabled = true;
  const ok = await runAuthorization(emails);
  el.submitManualAuthBtn.disabled = false;
  if (ok) el.manualEmailsInput.value = '';
});

/* ---------- Auth Events ---------- */
async function handleAuthClick(event) {
  const button = event.target.closest('[data-auth]');
  if (!button) return;
  switch (button.dataset.auth) {
    case 'login':  openLogin(); break;
    case 'add':    openAddModal(); break;
    case 'edit':   openEditModal(state.myProfile); break;
    case 'logout': await signOut(); break;
  }
}
el.authBar.addEventListener('click', handleAuthClick);
el.directory.addEventListener('click', handleAuthClick);

el.emailStepForm.addEventListener('submit', async event => {
  event.preventDefault();
  const email = el.loginEmailInput.value.trim();
  if (!email) return;

  el.sendOtpBtn.disabled = true;
  setStatus(el.emailStatus, 'Sending code...');
  const { error } = await sendOtp(email);
  el.sendOtpBtn.disabled = false;

  if (error) return setStatus(el.emailStatus, error.message, 'error');

  state.pendingEmail = email;
  el.otpPromptText.textContent = `Enter the 6-digit code sent to ${email}.`;
  el.otpCodeInput.value = '';
  setStatus(el.otpStatus);
  el.emailStepForm.hidden = true;
  el.otpStepForm.hidden = false;
  el.otpCodeInput.focus();
});

el.otpStepForm.addEventListener('submit', async event => {
  event.preventDefault();
  const token = el.otpCodeInput.value.trim();
  if (!token) return;

  el.verifyOtpBtn.disabled = true;
  setStatus(el.otpStatus, 'Verifying...');
  const { error } = await verifyOtp(state.pendingEmail, token);
  el.verifyOtpBtn.disabled = false;

  if (error) return setStatus(el.otpStatus, error.message, 'error');
  el.loginModal.close();
});

el.backToEmailBtn.addEventListener('click', () => {
  el.otpStepForm.hidden = true;
  el.emailStepForm.hidden = false;
  el.loginEmailInput.focus();
});

if (db) {
  db.auth.onAuthStateChange((event, session) => {
    const userId = session?.user?.id ?? null;
    if (userId === state.knownUserId) return;
    state.knownUserId = userId;
    setTimeout(() => {
      if (userId && el.loginModal.open) el.loginModal.close();
      loadDirectory();
    }, 0);
  });
}

/* ---------- Profile Edit, Add, & Delete ---------- */
el.editForm.addEventListener('submit', async event => {
  event.preventDefault();
  const target = state.editingTarget || state.myProfile;
  if (!target) return;
  const isOwn = state.myProfile && String(target.id) === String(state.myProfile.id);
  if (!isOwn && !isAdmin()) return;

  const linkedinRaw = el.editLinkedin.value.trim();
  if (linkedinRaw && !getSafeURL(linkedinRaw)) {
    return setStatus(el.editStatus, 'Enter a full LinkedIn URL starting with https://', 'error');
  }

  el.saveEditBtn.disabled = true;
  setStatus(el.editStatus, 'Saving...');

  const payload = {
    company: el.editCompany.value.trim(),
    role: el.editRole.value.trim(),
    city: el.editCity.value.trim(),
    number: el.editNumber.value.trim(),
    linkedin: linkedinRaw,
    birthday: el.editBirthday.value || target.birthday || null,
    updated_at: new Date().toISOString()
  };
  if (isOwn && state.session?.user?.id) payload.user_id = state.session.user.id;

  const { error } = await updateAlumni(target.id, payload);
  el.saveEditBtn.disabled = false;
  if (error) return setStatus(el.editStatus, error.message, 'error');

  state.editingTarget = null;
  el.editModal.close();
  await loadDirectory();
});

el.addForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!isAdmin()) return;

  const name = el.addName.value.trim();
  if (!name) return setStatus(el.addStatus, 'Please enter a name.', 'error');

  const linkedinRaw = el.addLinkedin.value.trim();
  if (linkedinRaw && !getSafeURL(linkedinRaw)) {
    return setStatus(el.addStatus, 'Enter a full LinkedIn URL starting with https://', 'error');
  }

  el.saveAddBtn.disabled = true;
  setStatus(el.addStatus, 'Adding alumnus...');

  const { error } = await addAlumni({
    name,
    batch: el.addBatch.value.trim(),
    company: el.addCompany.value.trim(),
    role: el.addRole.value.trim(),
    city: el.addCity.value.trim() || null,
    email: el.addEmail.value.trim().toLowerCase() || null,
    number: el.addNumber.value.trim(),
    linkedin: linkedinRaw,
    birthday: el.addBirthday.value || null
  });

  el.saveAddBtn.disabled = false;
  if (error) return setStatus(el.addStatus, error.message, 'error');

  el.addModal.close();
  await loadDirectory();
});

async function deleteAlumnus(id, name) {
  if (!isAdmin() || !id) return;
  const label = clean(name) || 'this alumnus';
  if (!window.confirm(`Remove ${label} from the directory? This cannot be undone.`)) return;
  const { error } = await deleteAlumniById(id);
  if (error) {
    window.alert(`Could not remove ${label}: ${error.message}`);
    return;
  }
  await loadDirectory();
}

/* ---------- Directory Filter & Card Events ---------- */
function setCompany(company) {
  state.company = company;
  el.companyFilter.value = company;
  renderTopCompanies();
  renderCards();
}

el.searchInput.addEventListener('input', debounce(renderCards));
el.companyFilter.addEventListener('change', e => setCompany(e.target.value));
el.sortOrder.addEventListener('change', e => { state.sort = e.target.value; renderCards(); });

el.batchFilters.addEventListener('click', e => {
  const button = e.target.closest('[data-batch]');
  if (!button) return;
  state.batch = button.dataset.batch;
  renderBatchPills();
  renderCards();
});

el.topCompanies.addEventListener('click', e => {
  const button = e.target.closest('[data-company]');
  if (button) setCompany(state.company === button.dataset.company ? 'All' : button.dataset.company);
});

el.directory.addEventListener('click', async e => {
  const phoneBtn = e.target.closest('[data-phone]');
  if (phoneBtn) return revealContact(phoneBtn);

  const profileBtn = e.target.closest('[data-view-profile]');
  if (profileBtn) return openProfileModal(profileBtn.dataset.viewProfile);

  const editBtn = e.target.closest('[data-edit-id]');
  if (editBtn) {
    const person = state.alumni.find(p => String(p.id) === String(editBtn.dataset.editId));
    if (person) openEditModal(person);
    return;
  }

  const deleteBtn = e.target.closest('[data-delete-id]');
  if (deleteBtn) {
    deleteBtn.disabled = true;
    await deleteAlumnus(deleteBtn.dataset.deleteId, deleteBtn.dataset.deleteName);
    deleteBtn.disabled = false;
  }
});

el.resetBtn.addEventListener('click', () => {
  state.batch = 'All';
  el.searchInput.value = '';
  renderBatchPills();
  setCompany('All');
});

/* ---------- Boot ---------- */
loadDirectory();
