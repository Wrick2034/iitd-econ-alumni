export const state = {
  alumni: [],
  batch: 'All',
  company: 'All',
  sort: 'batch-asc',
  session: null,
  myProfile: null,
  editingTarget: null,
  pendingEmail: '',
  knownUserId: null,
  activeProfileId: null,
  activeSteps: [],
  editingHistoryStep: null,
  pendingEmailRows: []
};

export const isAuthenticated = () => Boolean(state.session);
export const isAdmin = () => Boolean(state.myProfile?.is_admin);

// DOM Element Cache
const IDS = [
  'authBar', 'visitorBadge', 'searchInput', 'companyFilter', 'batchFilters',
  'topCompanies', 'sortOrder', 'resetBtn', 'stats', 'viewGridBtn', 'viewMapBtn',
  'alumniMapSection', 'alumniMap', 'mapUnmappedNote', 'directory', 'loginModal',
  'emailStepForm', 'loginEmailInput', 'emailStatus', 'sendOtpBtn', 'closeLoginBtn1',
  'otpStepForm', 'otpPromptText', 'otpCodeInput', 'otpStatus', 'backToEmailBtn',
  'verifyOtpBtn', 'editModal', 'editForm', 'editTitle', 'editSubtitle', 'editCompany',
  'editRole', 'editCity', 'editNumber', 'editLinkedin', 'editStatus', 'saveEditBtn',
  'closeEditBtn', 'editBirthday', 'addModal', 'addForm', 'addName', 'addBatch',
  'addCompany', 'addRole', 'addCity', 'addEmail', 'addNumber', 'addLinkedin',
  'addBirthday', 'addStatus', 'saveAddBtn', 'closeAddBtn', 'profileModal', 'pmAvatar',
  'pmName', 'pmBatch', 'pmMeta', 'pmTimeline', 'closeProfileBtn', 'addExperienceForm',
  'expFormTitle', 'pastRoleInput', 'pastCompanyInput', 'pastDateInput', 'pastEndDateInput',
  'pastExpStatus', 'cancelEditExpBtn', 'savePastExpBtn', 'adminAuthModal', 'closeAdminAuthBtn',
  'authorizeAllPendingBtn', 'pendingEmailsList', 'activeVisitorsList', 'manualAuthForm',
  'manualEmailsInput', 'adminAuthStatus', 'submitManualAuthBtn', 'registerModal',
  'registerForm', 'closeRegisterBtn', 'cancelRegisterBtn', 'regRoleType', 'regName',
  'regEmail', 'studentRegFields', 'regBatch', 'regCompany', 'regRole', 'regCity',
  'regNumber', 'regLinkedin', 'regBirthday', 'visitorRegFields', 'regVisitDuration',
  'customExpiryGroup', 'regCustomExpiry', 'registerStatus', 'submitRegisterBtn'
];

export const el = Object.fromEntries(IDS.map(id => [id, document.getElementById(id)]));
