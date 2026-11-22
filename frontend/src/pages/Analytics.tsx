import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  PieChart as PieChartIcon,
  BarChart3,
  Award,
  ArrowRight,
  Send,
  Code2,
  Video,
  CheckCircle2,
  Percent,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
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
  SAVED: '#64748b',            // slate-500
  APPLIED: '#3b82f6',          // blue-500
  ONLINE_ASSESSMENT: '#6366f1',// indigo-500
  INTERVIEW: '#f59e0b',        // amber-500
  OFFER: '#10b981',            // emerald-500
  REJECTED: '#f43f5e',         // rose-500
  WITHDRAWN: '#9ca3af',        // gray-400
};

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: 'Saved',
  APPLIED: 'Applied',
  ONLINE_ASSESSMENT: 'Online Assessment',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-500">Calculating your career metrics...</p>
        </div>
      </div>
    );
  }

  const pieChartData = distribution.map((item) => ({
    name: STATUS_LABELS[item.status] || item.status,
    value: item.count,
    color: STATUS_COLORS[item.status] || '#cbd5e1',
    percentage: item.percentage,
  }));

  const totalApplications = distribution.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Performance & Analytics</h1>
        <p className="text-sm text-slate-500 mt-1">
          Monitor your application lifecycle conversion funnel, stage distributions, and monthly trends.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Conversion Funnel Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            <h3 className="font-semibold text-slate-900">Application Conversion Funnel</h3>
          </div>
          <span className="text-xs text-slate-400 font-medium">Milestone-Based Pipeline</span>
        </div>

        {/* Funnel Stage Progression Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
          {/* Stage 1: Applied */}
          <div className="p-5 rounded-xl border border-blue-100 bg-blue-50/50 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">Stage 1</span>
                <Send className="w-4 h-4 text-blue-500" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-slate-900">Applied</h4>
              <p className="mt-1 text-3xl font-bold text-slate-900">{conversion?.applied ?? 0}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-blue-100/80 text-xs text-slate-500">
              Initial submissions
            </div>
          </div>

          {/* Stage 2: Assessment */}
          <div className="p-5 rounded-xl border border-indigo-100 bg-indigo-50/50 flex flex-col justify-between relative">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">Stage 2</span>
                <Code2 className="w-4 h-4 text-indigo-500" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-slate-900">Assessments (OA)</h4>
              <p className="mt-1 text-3xl font-bold text-slate-900">{conversion?.assessment ?? 0}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-indigo-100/80 flex items-center justify-between text-xs">
              <span className="text-slate-500">Conversion:</span>
              <span className="font-semibold text-indigo-700">{conversion?.assessmentRate ?? 0}%</span>
            </div>
          </div>

          {/* Stage 3: Interview */}
          <div className="p-5 rounded-xl border border-amber-100 bg-amber-50/50 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Stage 3</span>
                <Video className="w-4 h-4 text-amber-500" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-slate-900">Interviews</h4>
              <p className="mt-1 text-3xl font-bold text-slate-900">{conversion?.interview ?? 0}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-amber-100/80 flex items-center justify-between text-xs">
              <span className="text-slate-500">Conversion:</span>
              <span className="font-semibold text-amber-700">{conversion?.interviewRate ?? 0}%</span>
            </div>
          </div>

          {/* Stage 4: Offer */}
          <div className="p-5 rounded-xl border border-emerald-100 bg-emerald-50/50 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">Stage 4</span>
                <Award className="w-4 h-4 text-emerald-500" />
              </div>
              <h4 className="mt-2 text-sm font-semibold text-slate-900">Job Offers</h4>
              <p className="mt-1 text-3xl font-bold text-emerald-900">{conversion?.offer ?? 0}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-emerald-100/80 flex items-center justify-between text-xs">
              <span className="text-slate-500">Stage: <strong className="text-emerald-700">{conversion?.offerRate ?? 0}%</strong></span>
              <span className="text-slate-500">Overall: <strong className="text-emerald-700">{conversion?.overallRate ?? 0}%</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid: Status Donut & Monthly Trend Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Distribution Donut Chart */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-indigo-600" />
              <h3 className="font-semibold text-slate-900">Current Status Distribution</h3>
            </div>
            <span className="text-xs text-slate-500 font-medium">{totalApplications} Total</span>
          </div>

          {totalApplications === 0 ? (
            <div className="py-20 text-center flex flex-col items-center justify-center flex-1">
              <PieChartIcon className="w-10 h-10 text-slate-300 mb-2" />
              <p className="text-sm font-medium text-slate-600">No applications recorded</p>
              <p className="text-xs text-slate-400 mt-0.5">Submit applications to view stage breakdown.</p>
            </div>
          ) : (
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any, name: any, item: any) => [
                      `${value} apps (${item.payload.percentage}%)`,
                      name,
                    ]}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Monthly Trend Chart */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-600" />
              <h3 className="font-semibold text-slate-900">Application Velocity (Last 6 Months)</h3>
            </div>
            <span className="text-xs text-slate-400 font-medium">Monthly Trends</span>
          </div>

          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrends} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="monthlyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} tickLine={false} />
                <Tooltip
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
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Stage Breakdown Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-slate-900">Detailed Stage Breakdown</h3>
            <p className="text-xs text-slate-500 mt-0.5">Numeric breakdown of applications by stage</p>
          </div>
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-600">
            {distribution.length} Active Stages
          </span>
        </div>

        {distribution.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No stage distribution data available.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">Stage Status</th>
                  <th className="px-6 py-3">Applications Count</th>
                  <th className="px-6 py-3">Distribution Share</th>
                  <th className="px-6 py-3">Visual Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {distribution.map((item) => (
                  <tr key={item.status} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-800 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: STATUS_COLORS[item.status] }}
                      />
                      {STATUS_LABELS[item.status] || item.status}
                    </td>
                    <td className="px-6 py-4 text-slate-700 font-semibold">{item.count}</td>
                    <td className="px-6 py-4 text-slate-600">{item.percentage}%</td>
                    <td className="px-6 py-4 w-48">
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${item.percentage}%`,
                            backgroundColor: STATUS_COLORS[item.status],
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
