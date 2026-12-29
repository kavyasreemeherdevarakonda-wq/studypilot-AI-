import { getSupabaseAdmin } from '../lib/supabaseAdmin.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required. Please sign in to continue.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        error: 'Invalid authorization token.',
      });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        error: 'Your session has expired or is invalid. Please sign in again.',
      });
    }

    req.user = data.user;
    req.supabase = supabaseAdmin;
    return next();
  } catch (err) {
    return next(err);
  }
}
