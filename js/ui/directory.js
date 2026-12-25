import { IGNORED_RECRUITER_COMPANIES, LINKEDIN_ICON } from '../config.js';
import { state, el, isAuthenticated, isAdmin } from '../state.js';
import { clean, escapeHTML, getSafeURL, getInitials, byText, byBatch, isTouchDevice } from '../utils.js';
import { renderAlumniMap } from './map.js';

export function renderAuthBar(onOpenRegister, onOpenAdminAuth) {
  const isVisitor = isAuthenticated() && !state.myProfile && !isAdmin();
  if (el.visitorBadge) el.visitorBadge.hidden = !isVisitor;

  if (!isAuthenticated()) {
    el.authBar.innerHTML = `
      <button type="button" class="btn-auth" data-auth="login">Alumni login</button>
      <button type="button" class="btn-auth secondary" id="openRegisterBtn">Register</button>`;
    document.getElementById('openRegisterBtn')?.addEventListener('click', onOpenRegister);
    return;
  }

  const label = isVisitor
    ? `👁️ Visitor • ${state.session.user?.email || 'Guest'}`
    : (state.myProfile?.name || state.session.user?.email || 'Alumni');

  el.authBar.innerHTML = `
    <span class="user-badge">${isVisitor ? '' : '✓ '}${escapeHTML(label)}</span>
    ${isAdmin() ? '<button type="button" class="btn-auth" data-auth="add">+ Add Alumnus</button>' : ''}
    <button type="button" class="btn-auth secondary" id="openAdminAuthBtn" hidden>🔑 Manage Access</button>
    ${state.myProfile ? '<button type="button" class="btn-auth secondary" data-auth="edit">Edit my profile</button>' : ''}
    <button type="button" class="btn-auth secondary" data-auth="logout">Log out</button>`;

  const adminAuthBtn = document.getElementById('openAdminAuthBtn');
  if (adminAuthBtn) {
    adminAuthBtn.hidden = !isAdmin();
    adminAuthBtn.addEventListener('click', onOpenAdminAuth);
  }
}

export function renderBatchPills() {
  const batches = [...new Set(state.alumni.map(p => clean(p.batch)).filter(Boolean))].sort(byBatch);
  const pill = (value, label) => `
    <button type="button" class="pill ${value === state.batch ? 'active' : ''}"
            data-batch="${escapeHTML(value)}" aria-pressed="${value === state.batch}">${escapeHTML(label)}</button>`;
  el.batchFilters.innerHTML = pill('All', 'All Batches') + batches.map(b => pill(b, b)).join('');
}

export function populateCompanySelect() {
  const companies = [...new Set(state.alumni.map(p => clean(p.company)).filter(Boolean))].sort(byText);
  if (state.company !== 'All' && !companies.includes(state.company)) state.company = 'All';
  el.companyFilter.innerHTML = '<option value="All">All Companies</option>' +
    companies.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
  el.companyFilter.value = state.company;
}

export function renderTopCompanies() {
  const counts = new Map();
  state.alumni.forEach(p => {
    const company = clean(p.company);
    if (company && !IGNORED_RECRUITER_COMPANIES.has(company.toLowerCase())) {
      counts.set(company, (counts.get(company) || 0) + 1);
    }
  });
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || byText(a[0], b[0])).slice(0, 6);

  el.topCompanies.hidden = top.length === 0;
  el.topCompanies.innerHTML = top.length
    ? '<span class="top-label">Top recruiters:</span>' + top.map(([company, count]) => `
        <button type="button" class="recruiter-chip ${state.company === company ? 'active' : ''}"
                data-company="${escapeHTML(company)}" aria-pressed="${state.company === company}">
          ${escapeHTML(company)} (${count})
        </button>`).join('')
    : '';
}

export function getFilteredAlumni() {
  const term = el.searchInput.value.trim().toLocaleLowerCase();
  const isFacultyFilter = state.batch.toLowerCase() === 'faculty';
  const fields = isAuthenticated()
    ? ['name', 'batch', 'company', 'role', 'city', 'number']
    : ['name', 'batch', 'company', 'role', 'city'];

  return state.alumni
    .filter(person => {
      const batch = clean(person.batch);
      const isFacultyMember = batch.toLowerCase() === 'faculty';

      if (isFacultyFilter) {
        if (!isFacultyMember) return false;
      } else {
        if (isFacultyMember) return false;
        if (state.batch !== 'All' && batch !== state.batch) return false;
      }

      if (state.company !== 'All' && clean(person.company) !== state.company) {
        return false;
      }

      if (!term) return true;
      return fields.some(f => clean(person[f]).toLocaleLowerCase().includes(term));
    })
    .sort((a, b) => {
      const nameAsc = byText(clean(a.name), clean(b.name));
      switch (state.sort) {
        case 'name-asc':   return nameAsc;
        case 'name-desc':  return -nameAsc;
        case 'batch-desc': return byBatch(b.batch, a.batch) || nameAsc;
        default:           return byBatch(a.batch, b.batch) || nameAsc;
      }
    });
}

export function cardHTML(person) {
  const name = clean(person.name) || 'Name not listed';
  const batch = clean(person.batch);
  const company = clean(person.company);
  const role = clean(person.role);
  const city = clean(person.city);
  const phone = clean(person.number);
  const directURL = getSafeURL(person.linkedin);
  const isOwnCard = state.myProfile && person.id === state.myProfile.id;
  const canEdit = isOwnCard || isAdmin();
  const canDelete = isAdmin() && !isOwnCard;

  const query = encodeURIComponent(`${name} ${company} IIT Delhi`.replace(/\s+/g, ' ').trim());
  const linkedinURL = directURL || `https://www.linkedin.com/search/results/people/?keywords=${query}`;
  const linkedinLabel = directURL ? 'View LinkedIn ↗' : 'Find on LinkedIn ↗';
  const linkedinAria = directURL ? `View ${name}'s LinkedIn profile` : `Search for ${name} on LinkedIn`;

  let contactHTML;
  if (!isAuthenticated()) {
    contactHTML = '<button type="button" class="locked-note" data-auth="login">🔒 Sign in as an alum to view contact</button>';
  } else if (phone) {
    contactHTML = `<button type="button" class="btn reveal-btn" data-phone="${escapeHTML(encodeURIComponent(phone))}">📞 Show contact</button>`;
  } else {
    contactHTML = '<span class="no-contact">No contact shared</span>';
  }

  const adminButtonsHTML = (canEdit || canDelete) ? `
    <div class="card-admin-actions">
      ${canEdit ? `<button type="button" class="btn-edit-card" data-edit-id="${escapeHTML(person.id)}">${isOwnCard ? '✏️ Edit my profile' : '✏️ Edit'}</button>` : ''}
      ${canDelete ? `<button type="button" class="btn-delete-card" data-delete-id="${escapeHTML(person.id)}" data-delete-name="${escapeHTML(name)}" aria-label="Remove ${escapeHTML(name)}">Remove</button>` : ''}
    </div>` : '';

  return `
    <article class="alumni-card">
      <div class="avatar" aria-hidden="true">${escapeHTML(getInitials(name))}</div>
      <h2>${escapeHTML(name)}</h2>
      ${batch ? `<p class="batch-tag">${escapeHTML(batch)}</p>` : ''}
      ${company ? `<p class="company-name">🏢 ${escapeHTML(company)}</p>` : '<p class="company-empty">Organisation not listed</p>'}
      ${role ? `<p class="role-name">💼 ${escapeHTML(role)}</p>` : ''}
      ${city ? `<p class="role-name">📍 ${escapeHTML(city)}</p>` : ''}
      <div class="contact-area">${contactHTML}</div>
      <button type="button" class="btn-edit-card btn-view-profile" data-view-profile="${escapeHTML(person.id)}">
        📈 View Career &amp; Profile
      </button>
      <a class="btn-linkedin ${directURL ? 'direct' : ''}" href="${escapeHTML(linkedinURL)}"
         ${isTouchDevice ? '' : 'target="_blank" rel="noopener noreferrer"'}
         aria-label="${escapeHTML(linkedinAria)}">${LINKEDIN_ICON} ${linkedinLabel}</a>
      ${adminButtonsHTML}
    </article>`;
}

export function renderCards() {
  const filtered = getFilteredAlumni();
  const isFacultyFilter = state.batch.toLowerCase() === 'faculty';
  const hasFilters = state.batch !== 'All' || state.company !== 'All' || el.searchInput.value.trim() !== '';

  const totalPool = state.alumni.filter(p =>
    isFacultyFilter
      ? clean(p.batch).toLowerCase() === 'faculty'
      : clean(p.batch).toLowerCase() !== 'faculty'
  ).length;

  el.resetBtn.hidden = !hasFilters;
  el.stats.textContent = isFacultyFilter
    ? `Showing ${filtered.length} of ${totalPool} faculty`
    : `Showing ${filtered.length} of ${totalPool} alumni`;
  el.directory.innerHTML = filtered.length
    ? filtered.map(cardHTML).join('')
    : `<p class="empty-state">No ${isFacultyFilter ? 'faculty' : 'alumni'} match your filters. Try a different search or reset the filters.</p>`;

  if (!el.alumniMapSection.hidden) {
    renderAlumniMap();
  }
}

export function revealContact(button) {
  if (!isAuthenticated()) return;

  let rawNumber;
  try {
    rawNumber = decodeURIComponent(button.dataset.phone || '');
  } catch {
    button.textContent = 'Invalid contact details';
    button.disabled = true;
    return;
  }

  const area = button.closest('.contact-area');
  const parts = rawNumber.split(';').map(p => p.trim()).filter(Boolean);
  const digits = (parts[0] || '').replace(/\D/g, '').slice(-10);

  if (digits.length !== 10) {
    const message = document.createElement('span');
    message.className = 'phone-display';
    message.textContent = `Contact: ${rawNumber}`;
    area.replaceChildren(message);
    return;
  }

  const phoneDisplay = document.createElement('span');
  phoneDisplay.className = 'phone-display';
  phoneDisplay.textContent = `📞 +91 ${digits.slice(0, 5)} ${digits.slice(5)}`;

  const makeLink = (className, href, text, external) => {
    const a = document.createElement('a');
    a.className = `btn ${className}`;
    a.href = href;
    a.textContent = text;
    if (external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  };

  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(
    makeLink('btn-wa', `https://wa.me/91${digits}`, 'WhatsApp', true),
    makeLink('btn-call', `tel:+91${digits}`, '📞 Call', false)
  );

  const box = document.createElement('div');
  box.className = 'revealed-box';
  box.append(phoneDisplay);
  if (parts.length > 1) {
    const alt = document.createElement('span');
    alt.className = 'extra-contact';
    alt.textContent = `Alt: ${parts.slice(1).join(' / ')}`;
    box.append(alt);
  }
  box.append(actions);
  area.replaceChildren(box);
}
