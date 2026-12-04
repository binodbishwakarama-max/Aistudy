const PENDING_STUDY_DRAFT_KEY = 'mindflow_pending_study_draft';

export const sanitizeRedirectPath = (target, fallback = '/dashboard') => {
  if (typeof target !== 'string') return fallback;
  const trimmed = target.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  return trimmed;
};

export const getAuthRedirectPath = (location, fallback = '/dashboard') => {
  const params = new URLSearchParams(location?.search || '');
  const queryRedirect = params.get('redirect');
  if (queryRedirect) {
    return sanitizeRedirectPath(queryRedirect, fallback);
  }

  const from = location?.state?.from;
  if (from?.pathname) {
    return sanitizeRedirectPath(`${from.pathname}${from.search || ''}`, fallback);
  }

  return fallback;
};

export const getSubjectParam = (search = '') => {
  const params = new URLSearchParams(search);
  const subject = params.get('subject');
  return subject ? subject.trim() : '';
};

export const buildAuthLink = (basePath, { redirect, subject } = {}) => {
  const params = new URLSearchParams();
  if (redirect && redirect !== '/dashboard') {
    params.set('redirect', sanitizeRedirectPath(redirect, '/dashboard'));
  }
  if (subject) {
    params.set('subject', subject);
  }
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
};

export const savePendingStudyDraft = (draft) => {
  if (typeof window === 'undefined' || !draft?.text) return;
  try {
    sessionStorage.setItem(PENDING_STUDY_DRAFT_KEY, JSON.stringify({
      title: draft.title || '',
      text: draft.text,
      sourceLabel: draft.sourceLabel || '',
    }));
  } catch {
    // Ignore storage quota errors
  }
};

export const peekPendingStudyDraft = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_STUDY_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.text ? parsed : null;
  } catch {
    return null;
  }
};

export const clearPendingStudyDraft = () => {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(PENDING_STUDY_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
};

export const consumePendingStudyDraft = () => {
  const draft = peekPendingStudyDraft();
  if (draft) {
    clearPendingStudyDraft();
  }
  return draft;
};
