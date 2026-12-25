export const SUPABASE_URL = 'https://wejnllvjxgzykfqsboip.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_783DtjIUc6-AC5kFvMVb0A_-niQQDyP';

export const HIDDEN_DIRECTORY_EMAILS = new Set(['msc.economics.iitd@gmail.com']);
export const IGNORED_RECRUITER_COMPANIES = new Set([
  'indian institute of technology delhi',
  'iit delhi'
]);

export const DIRECTORY_COLUMNS = 'id,name,batch,company,role,city,linkedin';
export const PRIVATE_COLUMNS = `${DIRECTORY_COLUMNS},email,number,birthday,is_admin`;

export const CITY_COORDS = {
  'new delhi': [28.6139, 77.2090],
  'mumbai': [19.0760, 72.8777],
  'bengaluru': [12.9716, 77.5946],
  // ... rest of your CITY_COORDS object
};

export const LINKEDIN_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">...</svg>`;

export const configured = Boolean(window.supabase) && !SUPABASE_URL.includes('YOUR-PROJECT-REF');
export const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;
