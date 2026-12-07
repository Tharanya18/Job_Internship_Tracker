import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Lock,
  Mail,
  User,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  XCircle,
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

export const Register: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  // Password rules validation check matching auth-service policy
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  const isPasswordValid = hasMinLength && hasUppercase && hasDigit && hasSpecial;

  const passwordRules = [
    { key: 'length', label: 'At least 8 characters', passed: hasMinLength },
    { key: 'uppercase', label: 'At least 1 uppercase letter (A-Z)', passed: hasUppercase },
    { key: 'digit', label: 'At least 1 number (0-9)', passed: hasDigit },
    {
      key: 'special',
      label: 'At least 1 special character (!@#$%^&*...)',
      passed: hasSpecial,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    if (!isPasswordValid) {
      setError('Please fulfill all password requirements before submitting.');
      return;
    }

    setIsSubmitting(true);

    try {
      await register(name, email, password);
      navigate('/applications');
    } catch (err: any) {
      if (err.response?.data?.fieldErrors) {
        setFieldErrors(err.response.data.fieldErrors);
      } else if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Registration failed. Please check your inputs and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-ink antialiased grid grid-cols-1 lg:grid-cols-2">
      {/* Left Panel: Brand, Value Proposition & Career Journey */}
      <section className="relative bg-surface border-b lg:border-b-0 lg:border-r border-line flex flex-col justify-between px-6 py-8 sm:px-10 lg:px-14 lg:py-10 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-brand-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/3 left-1/4 w-[360px] h-[360px] rounded-full bg-brand-600/5 blur-3xl"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center shadow-[0_1px_2px_rgb(24_24_27/0.08)] shrink-0">
            <Briefcase className="w-5 h-5 text-on-primary" />
          </div>
          <div>
            <p className="font-semibold text-sm text-ink leading-tight">Smart Career Tracker</p>
            <p className="text-xs text-muted leading-tight mt-0.5">Application Manager</p>
          </div>
        </div>

        {/* Center Headline & Career Journey Visual Card */}
        <div className="relative z-10 my-10 lg:my-0 max-w-lg">
          <h1 className="text-3xl sm:text-4xl font-bold text-ink tracking-tight leading-[1.15]">
            Start organizing your job and internship search in one place.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-muted leading-relaxed">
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

        {/* Bottom Subtle Footer */}
        <div className="relative z-10 hidden lg:block">
          <p className="text-xs text-subtle">
            Smart Career Tracker · Built for focused job searches
          </p>
        </div>
      </section>

      {/* Right Panel: Registration Form Card */}
      <main className="bg-background flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md bg-surface border border-line rounded-xl shadow-[0_8px_24px_rgb(24_24_27/0.05),0_1px_3px_rgb(24_24_27/0.04)] p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-ink tracking-tight">Create student account</h2>
            <p className="mt-1 text-sm text-muted">
              Start organizing your job and internship search in one place
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-800 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="full-name" className="block text-sm font-medium text-ink mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User
                  className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-subtle pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-surface border border-line rounded-lg text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 transition-colors"
                />
              </div>
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-subtle pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@university.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 bg-surface border border-line rounded-lg text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 transition-colors"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-ink mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-subtle pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 chars with uppercase, number, symbol"
                  className="w-full pl-10 pr-10 py-2.5 bg-surface border border-line rounded-lg text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-subtle hover:text-ink focus:outline-none focus:ring-2 focus:ring-brand-600/20 transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-[18px] h-[18px]" />
                  ) : (
                    <Eye className="w-[18px] h-[18px]" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-rose-600 font-medium">{fieldErrors.password}</p>
              )}
            </div>

            {/* Password Requirements Checklist */}
            <div className="bg-surface-container-low border border-line rounded-lg p-3.5">
              <p className="text-xs font-semibold text-ink mb-2">Password Requirements:</p>
              <ul className="space-y-1.5">
                {passwordRules.map((rule) => (
                  <li
                    key={rule.key}
                    className={`flex items-center gap-2 text-xs transition-colors ${
                      rule.passed ? 'text-ink' : 'text-muted'
                    }`}
                  >
                    {rule.passed ? (
                      <CheckCircle2
                        className="w-4 h-4 text-status-offer shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle className="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                    )}
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !isPasswordValid}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-on-primary text-sm font-medium shadow-[0_1px_2px_rgb(24_24_27/0.05)] focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 active:scale-[0.99] transition-all disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Creating account...' : 'Create Account'}</span>
              <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </form>

          <p className="mt-6 pt-5 border-t border-line text-center text-sm text-muted">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-brand-600 hover:text-brand-700 transition-colors"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};
