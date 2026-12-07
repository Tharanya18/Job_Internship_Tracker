import React, { useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  PieChart as PieChartIcon,
  Award,
  Send,
  Code2,
  Video,
  FolderOpen,
  XCircle,
  Filter,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  ApplicationStatus,
  ConversionRates,
  MonthlyTrend,
  StatusDistribution,
} from '../types';
import { trackerService } from '../services/trackerService';

const STATUS_COLORS: Record<ApplicationStatus, string> = {
  SAVED: '#71717a',
  APPLIED: '#2563eb',
  ONLINE_ASSESSMENT: '#7c3aed',
  INTERVIEW: '#d97706',
  OFFER: '#059669',
  REJECTED: '#e11d48',
  WITHDRAWN: '#a1a1aa',
};

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  ONLINE_ASSESSMENT: 'Assessment',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

const formatPct = (value: number | undefined | null): string => `${Number(value ?? 0).toFixed(1)}%`;

export const Analytics: React.FC = () => {
  const [distribution, setDistribution] = useState<StatusDistribution[]>([]);
  const [monthlyTrends, setMonthlyTrends] = useState<MonthlyTrend[]>([]);
  const [conversion, setConversion] = useState<ConversionRates | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadAnalyticsData = async () => {
      try {
        setIsLoading(true);
        setError('');
        const [distData, trendsData, convData] = await Promise.all([
          trackerService.getStatusDistribution(),
          trackerService.getMonthlyTrends(),
          trackerService.getConversionRates(),
        ]);
        setDistribution(distData);
        setMonthlyTrends(trendsData);
        setConversion(convData);
      } catch (err: any) {
        console.error('Failed to load analytics data:', err);
        setError('Unable to load analytics metrics. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    loadAnalyticsData();
  }, []);

  const totalApplications = useMemo(
    () => distribution.reduce((sum, item) => sum + item.count, 0),
    [distribution]
  );

  const rejectedCount = useMemo(
    () => distribution.find((item) => item.status === 'REJECTED')?.count ?? 0,
    [distribution]
  );

  const rejectedRate = totalApplications > 0 ? (rejectedCount / totalApplications) * 100 : 0;

  const pieChartData = useMemo(
    () =>
      distribution.map((item) => ({
        status: item.status,
        name: STATUS_LABELS[item.status] || item.status,
        value: item.count,
        color: STATUS_COLORS[item.status] || '#a1a1aa',
        percentage: item.percentage,
      })),
    [distribution]
  );

  const peakTrend = useMemo(() => {
    if (monthlyTrends.length === 0) return null;
    return monthlyTrends.reduce((best, cur) => (cur.count > best.count ? cur : best), monthlyTrends[0]);
  }, [monthlyTrends]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-muted">Calculating your career metrics...</p>
        </div>
      </div>
    );
  }

  const appliedCount = conversion?.applied ?? 0;
  const assessmentCount = conversion?.assessment ?? 0;
  const interviewCount = conversion?.interview ?? 0;
  const offerCount = conversion?.offer ?? 0;

  const assessmentBarPct = appliedCount > 0 ? Math.min(100, (assessmentCount / appliedCount) * 100) : 0;
  const interviewBarPct = appliedCount > 0 ? Math.min(100, (interviewCount / appliedCount) * 100) : 0;
  const offerBarPct = appliedCount > 0 ? Math.min(100, (offerCount / appliedCount) * 100) : 0;

  const funnelStages = [
    {
      key: 'applied',
      title: 'Applied',
      subtitle: 'Initial submissions',
      icon: Send,
      iconBoxClass: 'bg-brand-50 text-brand-600',
      barClass: 'bg-brand-600',
      pctTextClass: 'text-indigo-100',
      count: appliedCount,
      barWidthPct: appliedCount > 0 ? 100 : 0,
      barLabel: appliedCount === 1 ? '1 Application' : `${appliedCount} Applications`,
      barPctText: '100%',
      mobileSummary: `${appliedCount} (100%)`,
      badgeText: 'Baseline',
      badgeClass: 'bg-surface-container-low text-muted',
    },
    {
      key: 'assessment',
      title: 'Assessment',
      subtitle: 'Online assessments (OA)',
      icon: Code2,
      iconBoxClass: 'bg-violet-50 text-status-assessment',
      barClass: 'bg-status-assessment',
      pctTextClass: 'text-violet-100',
      count: assessmentCount,
      barWidthPct: assessmentBarPct,
      barLabel: `${assessmentCount}`,
      barPctText: formatPct(assessmentBarPct),
      mobileSummary: `${assessmentCount} (${formatPct(conversion?.assessmentRate)})`,
      badgeText: `${formatPct(conversion?.assessmentRate)} conv.`,
      badgeClass: 'bg-violet-50 text-status-assessment font-semibold',
    },
    {
      key: 'interview',
      title: 'Interview',
      subtitle: 'Technical & behavioral',
      icon: Video,
      iconBoxClass: 'bg-amber-50 text-status-interview',
      barClass: 'bg-status-interview',
      pctTextClass: 'text-amber-100',
      count: interviewCount,
      barWidthPct: interviewBarPct,
      barLabel: `${interviewCount}`,
      barPctText: formatPct(interviewBarPct),
      mobileSummary: `${interviewCount} (${formatPct(conversion?.interviewRate)})`,
      badgeText: `${formatPct(conversion?.interviewRate)} conv.`,
      badgeClass: 'bg-amber-50 text-status-interview font-semibold',
    },
    {
      key: 'offer',
      title: 'Offer',
      subtitle: 'Final job offers',
      icon: Award,
      iconBoxClass: 'bg-emerald-50 text-status-offer',
      barClass: 'bg-status-offer',
      pctTextClass: 'text-emerald-100',
      count: offerCount,
      barWidthPct: offerBarPct,
      barLabel: `${offerCount}`,
      barPctText: formatPct(offerBarPct),
      mobileSummary: `${offerCount} (${formatPct(conversion?.overallRate)})`,
      badgeText: `${formatPct(conversion?.offerRate)} stage · ${formatPct(conversion?.overallRate)}`,
      badgeClass: 'bg-emerald-50 text-status-offer font-semibold',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-display text-ink">Analytics Overview</h1>
          <p className="text-sm text-muted">
            Monitor your application lifecycle conversion funnel, stage distributions, and monthly trends.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface border border-line shadow-card self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-brand-600" />
          <span className="text-[13px] font-medium text-ink">Pipeline Metrics</span>
          <span className="text-subtle">·</span>
          <span className="text-[13px] text-muted">Last 6 Months</span>
        </div>
      </header>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* 2. KPI Overview Row (4 Cards) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Applications */}
        <div className="bg-surface border border-line rounded-2xl shadow-card p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Total Applications</span>
            <div className="w-8 h-8 rounded-lg bg-surface-container-low flex items-center justify-center text-muted">
              <FolderOpen className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-[28px] font-bold tracking-tight text-ink leading-none">
              {totalApplications}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-[11px] font-semibold text-muted">
              Active
            </span>
          </div>
          <p className="text-[12px] text-muted">All submitted & tracked jobs</p>
        </div>

        {/* Interview Rate */}
        <div className="bg-surface border border-line rounded-2xl shadow-card p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Interview Rate</span>
            <div className="w-8 h-8 rounded-lg bg-brand-50 flex items-center justify-center text-brand-600">
              <TrendingUp className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="text-[28px] font-bold tracking-tight text-ink leading-none">
              {formatPct(interviewBarPct)}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-status-interview text-[11px] font-semibold">
              {interviewCount} of {appliedCount}
            </span>
          </div>
          <p className="text-[12px] text-muted">
            {interviewCount} of {appliedCount} applied reached interview
          </p>
        </div>

        {/* Offer Rate */}
        <div className="bg-surface border border-line rounded-2xl shadow-card p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Offer Rate</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-status-offer">
              <Award className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="text-[28px] font-bold tracking-tight text-ink leading-none">
              {formatPct(conversion?.overallRate)}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-status-offer text-[11px] font-semibold">
              {formatPct(conversion?.offerRate)} stage
            </span>
          </div>
          <p className="text-[12px] text-muted">
            {offerCount} of {appliedCount} applied · {formatPct(conversion?.offerRate)} stage
          </p>
        </div>

        {/* Rejection Rate */}
        <div className="bg-surface border border-line rounded-2xl shadow-card p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">Rejection Rate</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center text-status-rejected">
              <XCircle className="w-[18px] h-[18px]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className="text-[28px] font-bold tracking-tight text-ink leading-none">
              {formatPct(rejectedRate)}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-status-rejected text-[11px] font-semibold">
              {rejectedCount} of {totalApplications}
            </span>
          </div>
          <p className="text-[12px] text-muted">
            {rejectedCount} of {totalApplications} total applications
          </p>
        </div>
      </section>

      {/* 3. Application Conversion Funnel */}
      <section className="bg-surface border border-line rounded-2xl shadow-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-brand-600 shrink-0" />
              <h2 className="text-[16px] font-semibold text-ink">Application Conversion Funnel</h2>
            </div>
            <p className="text-[13px] text-muted">
              Proportional milestone progression from initial submission to offer
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-600 text-[12px] font-medium self-start sm:self-auto">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
            <span>Milestone-Based Pipeline</span>
          </span>
        </div>

        {/* Proportional Horizontal Stepped Funnel */}
        <div className="space-y-4">
          {funnelStages.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.key}
                className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 md:gap-4"
              >
                <div className="md:col-span-3 flex items-center justify-between md:justify-start gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${stage.iconBoxClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-ink leading-tight">
                        {stage.title}
                      </p>
                      <p className="text-[12px] text-muted">{stage.subtitle}</p>
                    </div>
                  </div>
                  <span className="md:hidden text-sm font-bold text-ink">{stage.mobileSummary}</span>
                </div>

                <div className="md:col-span-7">
                  <div className="w-full h-9 rounded-xl bg-surface-container-low p-1 flex items-center">
                    {stage.count > 0 ? (
                      <div
                        className={`h-full rounded-lg ${stage.barClass} flex items-center justify-between px-3 text-white transition-all duration-500`}
                        style={{
                          width: `${Math.max(stage.barWidthPct, 14)}%`,
                          minWidth: '72px',
                        }}
                      >
                        <span className="text-[12px] font-semibold truncate">{stage.barLabel}</span>
                        <span className={`text-[11px] font-medium shrink-0 ml-2 ${stage.pctTextClass}`}>
                          {stage.barPctText}
                        </span>
                      </div>
                    ) : (
                      <span className="px-3 text-[12px] font-medium text-muted">0 (0.0%)</span>
                    )}
                  </div>
                </div>

                <div className="hidden md:flex md:col-span-2 justify-end">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[12px] font-medium whitespace-nowrap ${stage.badgeClass}`}
                  >
                    {stage.badgeText}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Main Charts Row (Asymmetric 7/5 Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left (7 cols): Application Activity Trends */}
        <section className="lg:col-span-7 bg-surface border border-line rounded-2xl shadow-card p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-brand-600 shrink-0" />
                <h2 className="text-[16px] font-semibold text-ink">
                  Application Activity Trends (Last 6 Months)
                </h2>
              </div>
              <p className="text-[13px] text-muted">
                Monthly submission volume across recent recruiting months
              </p>
            </div>
            {peakTrend && peakTrend.count > 0 ? (
              <span className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-600 text-[12px] font-semibold shrink-0">
                Peak: {peakTrend.month} ({peakTrend.count})
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-surface-container-low text-muted text-[12px] font-medium shrink-0">
                Monthly Trends
              </span>
            )}
          </div>

          <div className="w-full h-64 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyTrends}
                margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="monthlyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e4e7" />
                <XAxis
                  dataKey="month"
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={{ stroke: '#d4d4d8' }}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#ffffff',
                    fontSize: '12px',
                    padding: '6px 10px',
                  }}
                  itemStyle={{ color: '#ffffff' }}
                  labelStyle={{ color: '#a1a1aa', marginBottom: '2px' }}
                  formatter={(value: any) => [`${value} Applications`, 'Submissions']}
                  labelFormatter={(label) => `Month: ${label}`}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#monthlyGradient)"
                  animationDuration={400}
                  dot={{ r: 3.5, fill: '#ffffff', stroke: '#4f46e5', strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: '#4f46e5', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right (5 cols): Status Distribution */}
        <section className="lg:col-span-5 bg-surface border border-line rounded-2xl shadow-card p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-brand-600 shrink-0" />
              <h2 className="text-[16px] font-semibold text-ink">Status Distribution</h2>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-container-low border border-line text-[12px] font-medium text-muted shrink-0">
              {distribution.length} {distribution.length === 1 ? 'Stage' : 'Stages'}
            </span>
          </div>

          {totalApplications === 0 ? (
            <div className="py-16 text-center flex flex-col items-center justify-center flex-1">
              <PieChartIcon className="w-10 h-10 text-subtle mb-2" />
              <p className="text-sm font-medium text-ink">No applications recorded</p>
              <p className="text-xs text-muted mt-0.5">
                Submit applications to view stage breakdown.
              </p>
            </div>
          ) : (
            <>
              <div className="relative flex items-center justify-center h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                      animationDuration={400}
                    >
                      {pieChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#18181b',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '12px',
                        padding: '6px 10px',
                      }}
                      itemStyle={{ color: '#ffffff' }}
                      formatter={(value: any, name: any, item: any) => [
                        `${value} (${item.payload.percentage}%)`,
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[26px] font-bold tracking-tight text-ink leading-none">
                    {totalApplications}
                  </span>
                  <span className="text-[12px] font-medium text-muted mt-1">Total</span>
                </div>
              </div>

              {/* Structured Legend */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-3 border-t border-line">
                {pieChartData.map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between text-[13px] gap-2"
                  >
                    <span className="flex items-center gap-2 text-ink font-medium truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="text-muted shrink-0">
                      {item.value}{' '}
                      <span className="text-[11px]">({Number(item.percentage).toFixed(1)}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* 5. Detailed Stage Breakdown */}
      <section className="bg-surface border border-line rounded-2xl shadow-card overflow-hidden">
        <div className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-line">
          <div className="space-y-0.5">
            <h2 className="text-[16px] font-semibold text-ink">Detailed Stage Breakdown</h2>
            <p className="text-[13px] text-muted">Numeric breakdown of applications by stage</p>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-surface-container-low border border-line text-[12px] font-medium text-ink self-start sm:self-auto">
            {distribution.length} Active {distribution.length === 1 ? 'Stage' : 'Stages'}
          </span>
        </div>

        {distribution.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">
            No stage distribution data available.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-surface-container-low/50">
                  <th className="py-3 px-6 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    Stage Status
                  </th>
                  <th className="py-3 px-6 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    Applications Count
                  </th>
                  <th className="py-3 px-6 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    Distribution Share
                  </th>
                  <th className="py-3 px-6 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    Visual Progress
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {distribution.map((item) => {
                  const color = STATUS_COLORS[item.status] || '#a1a1aa';
                  return (
                    <tr
                      key={item.status}
                      className="hover:bg-surface-container-low/40 transition-colors"
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <span className="text-[14px] font-medium text-ink">
                            {STATUS_LABELS[item.status] || item.status}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-[14px] font-medium text-ink">{item.count}</td>
                      <td className="py-4 px-6 text-[14px] text-muted">
                        {Number(item.percentage).toFixed(1)}%
                      </td>
                      <td className="py-4 px-6 w-56">
                        <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${item.percentage}%`,
                              backgroundColor: color,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
