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
  'delhi': [28.6139, 77.2090],
  'ncr': [28.5355, 77.3910],
  'gurgaon': [28.4595, 77.0266],
  'gurugram': [28.4595, 77.0266],
  'noida': [28.5355, 77.3910],
  'mumbai': [19.0760, 72.8777],
  'bengaluru': [12.9716, 77.5946],
  'bangalore': [12.9716, 77.5946],
  'hyderabad': [17.3850, 78.4867],
  'chennai': [13.0827, 80.2707],
  'kolkata': [22.5726, 88.3639],
  'pune': [18.5204, 73.8567],
  'ahmedabad': [23.0225, 72.5714],
  'london': [51.5072, -0.1276],
  'new york': [40.7128, -74.0060],
  'singapore': [1.3521, 103.8198],
  'dubai': [25.2048, 55.2708],
  'toronto': [43.6532, -79.3832],
  'washington': [38.9072, -77.0369]
};

export const LINKEDIN_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>`;

export const configured = Boolean(window.supabase) && !SUPABASE_URL.includes('YOUR-PROJECT-REF');
export const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;
