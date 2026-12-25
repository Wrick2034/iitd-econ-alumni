import { db, DIRECTORY_COLUMNS, PRIVATE_COLUMNS, HIDDEN_DIRECTORY_EMAILS } from './config.js';
import { clean } from './utils.js';

export async function fetchSessionAndDirectory() {
  const { data: { session } } = await db.auth.getSession();

  if (session) {
    // Verify with Supabase Auth server that user hasn't been revoked/deleted
    const { data: userCheck, error: userErr } = await db.auth.getUser();
    if (userErr || !userCheck?.user) {
      await db.auth.signOut({ scope: 'local' });
      return { session: null, myProfile: null, alumni: await fetchPublicAlumni(), forcedLogout: true };
    }

    const { data: fullData, error: fullErr } = await db
      .from('alumni')
      .select(PRIVATE_COLUMNS)
      .order('id', { ascending: true });

    // If access was revoked while JWT was still cached, force immediate local sign-out
    if (fullErr || !fullData || fullData.length === 0) {
      await db.auth.signOut({ scope: 'local' });
      return { session: null, myProfile: null, alumni: await fetchPublicAlumni(), forcedLogout: true };
    }

    const email = clean(session.user?.email).toLowerCase();
    const { data: meData, error: meErr } = email
      ? await db.from('alumni').select(PRIVATE_COLUMNS).ilike('email', email.replace(/[\\%_]/g, '\\$&')).maybeSingle()
      : { data: null, error: null };

    if (meErr) console.warn('Could not match your profile:', meErr);

    const alumni = fullData.filter(p => !HIDDEN_DIRECTORY_EMAILS.has(clean(p.email).toLowerCase()));
    return { session, myProfile: meData || null, alumni, forcedLogout: false };
  }

  return { session: null, myProfile: null, alumni: await fetchPublicAlumni(), forcedLogout: false };
}

async function fetchPublicAlumni() {
  const { data, error } = await db
    .from('public_alumni')
    .select(DIRECTORY_COLUMNS)
    .order('id', { ascending: true });
  if (error) throw error;
  return data || [];
}

export const sendOtp = email =>
  db.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });

export const verifyOtp = (email, token) =>
  db.auth.verifyOtp({ email, token, type: 'email' });

export const signOut = () =>
  db.auth.signOut({ scope: 'local' });

export const submitAccessRequest = payload =>
  db.from('access_requests').insert(payload);

export const updateAlumni = (id, payload) =>
  db.from('alumni').update(payload).eq('id', id);

export const addAlumni = payload =>
  db.from('alumni').insert(payload);

export const deleteAlumniById = id =>
  db.from('alumni').delete().eq('id', id);

export const fetchCareerHistory = alumniId =>
  db.from('career_history')
    .select('id, new_company, new_role, changed_at, ended_at')
    .eq('alumni_id', alumniId)
    .order('changed_at', { ascending: false });

export const insertCareerHistory = payload =>
  db.from('career_history').insert(payload);

export const updateCareerHistory = (id, payload) =>
  db.from('career_history').update(payload).eq('id', id).select('id');

export const deleteCareerHistory = id =>
  db.from('career_history').delete().eq('id', id);

export const fetchPendingRequests = () =>
  db.from('access_requests')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

export const approveRequest = (reqId, customExpiresAt) =>
  db.rpc('approve_access_request', { req_id: reqId, custom_expires_at: customExpiresAt });

export const rejectRequest = reqId =>
  db.from('access_requests').update({ status: 'rejected' }).eq('id', reqId);

export const fetchActiveVisitors = () =>
  db.rpc('get_active_visitors');

export const revokeVisitor = userId =>
  db.rpc('revoke_visitor_access', { target_user_id: userId });

export const authorizeEmails = emails =>
  db.rpc('authorize_emails', { target_emails: emails });
