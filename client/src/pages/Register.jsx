import React, { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Mail, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandMark from '../components/BrandMark';
import Button from '../components/ui/Button';
import InputField from '../components/ui/InputField';
import { buildAuthLink, getAuthRedirectPath, getSubjectParam } from '../utils/authRedirect';

const validateName = (value) => {
  if (!value.trim()) return 'Full name is required.';
  if (value.trim().length < 2) return 'Enter at least 2 characters.';
  return '';
};

const validateEmail = (value) => {
  if (!value.trim()) return 'Email is required.';
  if (!/\S+@\S+\.\S+/.test(value)) return 'Enter a valid email address.';
  return '';
};

const validatePassword = (value) => {
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Use at least 8 characters.';
  return '';
};

const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const { register, loginWithGoogle, authError, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = useMemo(() => getAuthRedirectPath(location, '/dashboard'), [location]);
  const subjectCode = useMemo(() => getSubjectParam(location.search), [location.search]);

  const fieldErrors = useMemo(
    () => ({
      name: touched.name ? validateName(name) : '',
      email: touched.email ? validateEmail(email) : '',
      password: touched.password ? validatePassword(password) : '',
    }),
    [name, email, password, touched],
  );

  if (!loading && user) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setTouched({ name: true, email: true, password: true });
    if ([validateName(name), validateEmail(email), validatePassword(password)].some(Boolean)) return;

    setSubmitting(true);
    try {
      const result = await register(name.trim(), email, password);
      if (result?.session) {
        navigate(redirectTarget, { replace: true });
      } else {
        setVerificationSent(true);
      }
    } catch (error) {
      setSubmitError(error?.message || 'Unable to create your account right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const bannerError = submitError || authError;

  return (
    <div className="app-shell">
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-[max(1rem,var(--safe-area-left))] pr-[max(1rem,var(--safe-area-right))] py-10 pt-[calc(2.5rem+var(--safe-area-top))] pb-[calc(2.5rem+var(--safe-area-bottom))] sm:px-6">
        <Link to="/" className="inline-flex items-center gap-3">
          <BrandMark />
          <span className="font-heading text-xl font-bold tracking-tight">MindFlow</span>
        </Link>

        <h1 className="font-heading mt-10 text-3xl font-bold tracking-tight sm:text-4xl">
          Create your workspace
        </h1>
        <p className="mt-3 text-base leading-7 text-[var(--text-secondary)]">
          {subjectCode
            ? `Create a free account to build flashcards and quizzes for ${subjectCode}.`
            : 'Upload notes, generate flashcards, and keep due reviews in one place.'}
        </p>

        {verificationSent && (
          <div role="status" className="mt-6 rounded-[var(--radius-md)] border border-[rgba(36,138,61,0.25)] bg-[var(--success-soft)] px-4 py-3 text-sm text-[var(--text-primary)]">
            Account created. Open the verification email sent to <strong>{email}</strong>, then{' '}
            <Link to={buildAuthLink('/login', { redirect: redirectTarget, subject: subjectCode })} className="font-semibold text-[var(--accent)] underline">
              sign in here
            </Link>
            .
          </div>
        )}

        {bannerError && (
          <div role="alert" className="mt-6 rounded-[var(--radius-md)] border border-[rgba(215,0,21,0.2)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
            {bannerError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <InputField
            label="Full name"
            value={name}
            icon={UserRound}
            placeholder="Alex Chen"
            autoComplete="name"
            onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
            onChange={(event) => setName(event.target.value)}
            error={fieldErrors.name}
          />

          <InputField
            label="Email"
            type="email"
            value={email}
            icon={Mail}
            placeholder="you@example.com"
            autoComplete="email"
            onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
            onChange={(event) => setEmail(event.target.value)}
            error={fieldErrors.email}
          />

          <InputField
            label="Password"
            type={passwordVisible ? 'text' : 'password'}
            value={password}
            placeholder="Create a secure password"
            autoComplete="new-password"
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
            helper={!fieldErrors.password ? 'Use at least 8 characters.' : ''}
            endAdornment={
              <button
                type="button"
                onClick={() => setPasswordVisible((prev) => !prev)}
                className="-mr-1.5 flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[rgba(0,0,0,0.04)] hover:text-[var(--text-primary)]"
                aria-label={passwordVisible ? 'Hide password' : 'Show password'}
              >
                {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            }
          />

          <Button type="submit" loading={submitting} rightIcon={ArrowRight} className="mt-2 w-full justify-center" size="lg">
            Create account
          </Button>
        </form>

        <div className="mt-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[var(--border)]" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-[var(--bg-surface)] px-3 text-[var(--text-muted)]">Or</span>
            </div>
          </div>

          <Button variant="secondary" className="mt-4 w-full justify-center" onClick={() => loginWithGoogle(redirectTarget)} leftIcon={GoogleIcon}>
            Continue with Google
          </Button>
        </div>

        <p className="mt-8 text-center text-sm text-[var(--text-muted)]">
          Already have an account?{' '}
          <Link to={buildAuthLink('/login', { redirect: redirectTarget, subject: subjectCode })} className="font-semibold text-[var(--accent)]">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
