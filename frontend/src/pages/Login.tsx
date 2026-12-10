import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';

import {
  Briefcase,
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Send,
  ClipboardList,
  Users,
  BadgeCheck,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CAREER_JOURNEY_STAGES = [
  {
    label: 'Applied',
    icon: Send,
    tileClass: 'bg-brand-50 border border-brand-200 text-brand-600',
  },
  {
    label: 'Assessment',
    icon: ClipboardList,
    tileClass: 'bg-brand-50 border border-brand-200 text-status-assessment',
  },
  {
    label: 'Interview',
    icon: Users,
    tileClass: 'bg-brand-50 border border-brand-200 text-brand-600',
  },
  {
    label: 'Offer',
    icon: BadgeCheck,
    tileClass: 'bg-brand-600 text-on-primary shadow-[0_1px_2px_rgb(24_24_27/0.08)]',
  },
];

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const isSessionExpired = queryParams.get('expired') === 'true';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await login(email, password);
      navigate('/applications');
    } catch (err: any) {
      if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Failed to sign in. Please check your credentials.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-ink antialiased grid grid-cols-1 lg:grid-cols-2">
      {/* Left Panel: Brand & Value Proposition */}
      <section className="relative overflow-hidden bg-surface border-b lg:border-b-0 lg:border-r border-line px-6 py-8 sm:px-12 lg:px-16 lg:py-10 flex flex-col justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-[560px] h-[560px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(79, 70, 229, 0.06) 0%, rgba(99, 102, 241, 0.03) 45%, transparent 70%)',
          }}
        />

        {/* Brand Logo */}
        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-600 text-on-primary flex items-center justify-center shadow-card shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-ink leading-tight">
              Smart Career Tracker
            </div>
            <div className="text-xs text-muted leading-tight mt-0.5">Application Manager</div>
          </div>
        </div>

        {/* Value Proposition & Career Journey Stepper */}
        <div className="relative my-10 lg:my-0 max-w-lg">
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-ink leading-[1.12]">
            Manage every job and internship application in one place.
          </h1>
          <p className="mt-3 text-sm sm:text-base text-muted leading-relaxed">
            Built for university students and early-career engineers to track deadlines, interview
            stages, and offers with clarity.
          </p>

          <div className="mt-8 bg-surface border border-line rounded-xl p-5 shadow-[0_8px_24px_rgb(24_24_27/0.05),0_1px_3px_rgb(24_24_27/0.04)]">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <p className="text-sm font-semibold text-ink">Career Journey</p>
                <p className="text-xs text-muted">From application to offer</p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
                <span>4 Stages</span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              {CAREER_JOURNEY_STAGES.map((stage, index) => {
                const Icon = stage.icon;
                return (
                  <React.Fragment key={stage.label}>
                    <div className="flex flex-col items-center text-center gap-2 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center ${stage.tileClass}`}
                      >
                        <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-medium text-ink">{stage.label}</span>
                    </div>

                    {index < CAREER_JOURNEY_STAGES.length - 1 && (
                      <div className="flex-1 flex items-center justify-center -mt-5">
                        <div className="h-px w-full bg-line" />
                        <ChevronRight
                          className="w-3.5 h-3.5 text-subtle shrink-0 mx-0.5"
                          aria-hidden="true"
                        />
                        <div className="h-px w-full bg-line" />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>

        {/* Subtle Footer */}
        <div className="relative hidden lg:block text-xs text-subtle">
          Smart Career Tracker · Built for focused job searches
        </div>
      </section>

      {/* Right Panel: Sign In Form */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md bg-surface border border-line rounded-xl shadow-[0_12px_32px_-8px_rgba(24,24,27,0.08),0_2px_6px_-1px_rgba(24,24,27,0.04)] p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-ink">Welcome back</h2>
            <p className="mt-1.5 text-sm text-muted">
              Sign in to track your career applications and deadlines
            </p>
          </div>

          {isSessionExpired && (
            <div className="mb-5 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2 text-amber-800 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>Your session has expired. Please sign in again.</span>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-800 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink mb-1.5">
                University / Personal Email
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-subtle">
                  <Mail className="w-[18px] h-[18px]" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="block w-full h-11 rounded-lg border border-line bg-surface pl-10 pr-3 text-sm text-ink placeholder:text-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-ink mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-subtle">
                  <Lock className="w-[18px] h-[18px]" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full h-11 rounded-lg border border-line bg-surface pl-10 pr-10 text-sm text-ink placeholder:text-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-subtle hover:text-ink transition-colors focus:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="w-[18px] h-[18px]" />
                  ) : (
                    <Eye className="w-[18px] h-[18px]" />
                  )}
                </button>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 flex items-center justify-center gap-2 rounded-lg bg-brand-600 hover:bg-brand-700 active:scale-[0.99] shadow-sm shadow-brand-600/25 transition-all duration-150 px-4 text-sm font-semibold text-on-primary focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 disabled:opacity-50"
              >
                <span>{isSubmitting ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight className="w-[18px] h-[18px]" />
              </button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-line text-center">
            <p className="text-sm text-muted">
              Don't have an account?
              <Link
                to="/register"
                className="font-medium text-brand-600 hover:text-brand-700 transition-colors ml-1"
              >
                Register here
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
