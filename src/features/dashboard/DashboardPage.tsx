import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Users,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Activity,
  FileCheck,
  Award,
  History,
  Calendar,
  Scale,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Receipt,
  Heart,
  BarChart3,
  BookOpen,
  ArrowUpRight,
  AlertCircle,
  Wallet,
  Building2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoginHistoryModal } from './LoginHistoryModal';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { fetchDashboardData, type DashboardData } from './dashboardService';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { useAuth } from '@/features/auth/AuthContext';

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const navigate = useNavigate();
  const canViewFinancials = hasRole(['admin', 'manager']);

  const now = new Date();
  const currentMonth = MONTHS[now.getMonth()];
  const currentYear = now.getFullYear();

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setErrorMsg(null);
    fetchDashboardData(selectedMonth, selectedYear)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        console.error(err);
        setErrorMsg('Unable to load dashboard metrics. Please try refreshing.');
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const shiftMonth = (delta: number) => {
    const idx = MONTHS.indexOf(selectedMonth);
    const nextIdx = idx + delta;
    if (nextIdx < 0) {
      setSelectedMonth(MONTHS[11]);
      setSelectedYear((y) => y - 1);
    } else if (nextIdx > 11) {
      setSelectedMonth(MONTHS[0]);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth(MONTHS[nextIdx]);
    }
  };

  const resetToCurrentPeriod = () => {
    setSelectedMonth(currentMonth);
    setSelectedYear(currentYear);
  };

  const isCurrentPeriod = selectedMonth === currentMonth && selectedYear === currentYear;

  if (errorMsg && !data) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full border-red-200 bg-white shadow-sm">
          <CardContent className="p-6 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <AlertCircle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">Dashboard Load Failed</h3>
              <p className="text-xs text-slate-500">{errorMsg}</p>
            </div>
            <Button onClick={loadData} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-6 animate-pulse-soft pb-10">
        <div className="h-24 rounded-2xl bg-white/80 border border-slate-200/80" />
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/80 border border-slate-200/80" />
          ))}
        </div>
        {canViewFinancials && (
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-white/80 border border-slate-200/80" />
            ))}
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-80 lg:col-span-2 rounded-2xl bg-white/80 border border-slate-200/80" />
          <div className="h-80 rounded-2xl bg-white/80 border border-slate-200/80" />
        </div>
      </div>
    );
  }

  const { kpis, meta, enrollmentChart, attendanceChart, revenueChart, recentActivities, monthLabel } = data;

  const revenueVal = kpis.monthlyRevenue.value;
  const expensesVal = kpis.monthlyExpenses.value;
  const netVal = kpis.netMargin.value;
  const netIsPositive = netVal >= 0;

  const marginPct = revenueVal > 0 ? Math.round((netVal / revenueVal) * 100) : 0;
  const expenseRatioPct = revenueVal > 0 ? Math.round((expensesVal / revenueVal) * 100) : 0;

  const totalYearAdmissions = enrollmentChart.reduce((sum, item) => sum + item.students, 0);
  const peakEnrollment = enrollmentChart.reduce(
    (best, cur) => (cur.students > best.students ? cur : best),
    { month: '—', students: 0 },
  );

  const revenueTotal = revenueChart.reduce((sum, item) => sum + item.value, 0);

  const shortcuts: {
    title: string;
    subtitle: string;
    href: string;
    icon: ReactNode;
    accent: string;
  }[] = [
    {
      title: 'Student Directory',
      subtitle: 'Enroll & profiles',
      href: '/students',
      icon: <GraduationCap className="h-5 w-5 text-blue-600" />,
      accent: 'bg-blue-50 border-blue-100 group-hover:bg-blue-100/80',
    },
    {
      title: 'Invoices & Fees',
      subtitle: 'Billing & challans',
      href: '/invoices',
      icon: <Receipt className="h-5 w-5 text-emerald-600" />,
      accent: 'bg-emerald-50 border-emerald-100 group-hover:bg-emerald-100/80',
    },
    {
      title: 'Expenses',
      subtitle: 'Monthly outflows',
      href: '/expenses',
      icon: <TrendingDown className="h-5 w-5 text-amber-600" />,
      accent: 'bg-amber-50 border-amber-100 group-hover:bg-amber-100/80',
    },
    ...(canViewFinancials
      ? [
          {
            title: 'Monthly Ledger',
            subtitle: '55/45 split & payouts',
            href: '/ledger',
            icon: <Scale className="h-5 w-5 text-indigo-600" />,
            accent: 'bg-indigo-50 border-indigo-100 group-hover:bg-indigo-100/80',
          },
          {
            title: 'Student Charity',
            subtitle: 'Aid & scholarships',
            href: '/charity',
            icon: <Heart className="h-5 w-5 text-rose-600" />,
            accent: 'bg-rose-50 border-rose-100 group-hover:bg-rose-100/80',
          },
          {
            title: 'Reports',
            subtitle: 'Monthly statements',
            href: '/reports',
            icon: <BarChart3 className="h-5 w-5 text-violet-600" />,
            accent: 'bg-violet-50 border-violet-100 group-hover:bg-violet-100/80',
          },
        ]
      : [
          {
            title: 'Academy Students',
            subtitle: 'Evening classes',
            href: '/academy-students',
            icon: <Building2 className="h-5 w-5 text-indigo-600" />,
            accent: 'bg-indigo-50 border-indigo-100 group-hover:bg-indigo-100/80',
          },
          {
            title: 'Student Charity',
            subtitle: 'Aid & scholarships',
            href: '/charity',
            icon: <Heart className="h-5 w-5 text-rose-600" />,
            accent: 'bg-rose-50 border-rose-100 group-hover:bg-rose-100/80',
          },
          {
            title: 'Exams',
            subtitle: 'Marks & results',
            href: '/exams',
            icon: <BookOpen className="h-5 w-5 text-violet-600" />,
            accent: 'bg-violet-50 border-violet-100 group-hover:bg-violet-100/80',
          },
        ]),
  ];

  return (
    <div className="space-y-6 animate-fade-in gradient-mesh min-h-screen pb-10">
      {/* Top Executive Dashboard Header */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/95 backdrop-blur-sm p-5 shadow-xs relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1 school-stripe opacity-90" />

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {monthLabel} Snapshot
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                Strict Monthly Reporting
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Welcome back, {user?.displayName || 'Administrator'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Real-time overview of students, attendance, collections, and operational expenses for{' '}
              <span className="font-semibold text-slate-700">{monthLabel}</span>.
            </p>
          </div>

          {/* Unified Period & Utility Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Period Switcher */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                title="Previous Month"
                className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 hover:shadow-2xs transition-all cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1 px-1.5">
                <Calendar className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-8 rounded-lg border-none bg-transparent px-1 text-xs font-bold text-slate-800 focus:outline-none focus:ring-0 cursor-pointer"
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={2020}
                  max={2035}
                  value={selectedYear}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    if (y >= 2000 && y <= 2100) setSelectedYear(y);
                  }}
                  className="h-8 w-16 rounded-lg border border-slate-200/80 bg-white px-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 text-center tabular-nums"
                />
              </div>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                title="Next Month"
                className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 hover:shadow-2xs transition-all cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {!isCurrentPeriod && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetToCurrentPeriod}
                className="h-10 rounded-xl border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100 text-xs font-bold"
              >
                Current Month
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={loadData}
              title="Refresh Dashboard"
              className="h-10 w-10 rounded-xl border-slate-200 bg-white text-slate-600 hover:text-blue-600"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>

            {canViewFinancials && (
              <Button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold gap-2 px-4 shadow-xs"
              >
                <History className="h-4 w-4" />
                <span>Login History</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {isHistoryOpen && <LoginHistoryModal onClose={() => setIsHistoryOpen(false)} />}

      {/* Row 1: Institution Overview (Balanced 3-column grid) */}
      <div className="grid gap-4 sm:grid-cols-3">
        {/* Total Active Students */}
        <Card
          onClick={() => navigate('/students')}
          className="border-slate-200/80 bg-white shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 h-20 w-20 rounded-bl-full bg-blue-50/80 group-hover:scale-110 transition-transform" />
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Total Active Students
                </p>
                <h3 className="text-3xl font-black tracking-tight text-slate-900 tabular-nums">
                  {formatNumber(kpis.totalStudents.value)}
                </h3>
              </div>
              <div className="h-11 w-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                <GraduationCap className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                <strong className="text-slate-700">{formatNumber(meta?.schoolStudents ?? kpis.totalStudents.value)}</strong> School
                {' · '}
                <strong className="text-slate-700">{formatNumber(meta?.academyStudents ?? 0)}</strong> Academy
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600 transition-colors" />
            </div>
          </CardContent>
        </Card>

        {/* Active Teachers */}
        <Card
          onClick={() => navigate('/teachers')}
          className="border-slate-200/80 bg-white shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 h-20 w-20 rounded-bl-full bg-indigo-50/80 group-hover:scale-110 transition-transform" />
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Active Faculty Staff
                </p>
                <h3 className="text-3xl font-black tracking-tight text-slate-900 tabular-nums">
                  {formatNumber(kpis.totalTeachers.value)}
                </h3>
              </div>
              <div className="h-11 w-11 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">Currently active teachers &amp; staff</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
            </div>
          </CardContent>
        </Card>

        {/* Board Registrations */}
        <Card
          onClick={() => navigate('/registrations')}
          className="border-slate-200/80 bg-white shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 h-20 w-20 rounded-bl-full bg-violet-50/80 group-hover:scale-110 transition-transform" />
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Board Registrations
                </p>
                <h3 className="text-3xl font-black tracking-tight text-slate-900 tabular-nums">
                  {formatNumber(kpis.boardRegistrations.value)}
                </h3>
              </div>
              <div className="h-11 w-11 rounded-xl bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                <Award className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">9th &amp; 10th grade board records</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-violet-600 transition-colors" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Monthly Financial Snapshot (Balanced 3-column grid for Admin/Manager) */}
      {canViewFinancials && (
        <div className="grid gap-4 md:grid-cols-3">
          {/* Monthly Revenue */}
          <Card
            onClick={() => navigate('/invoices')}
            className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/50 via-white to-white shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      Monthly Revenue
                    </p>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-700 tabular-nums">
                    {formatCurrency(revenueVal)}
                  </h3>
                </div>
                <div className="h-11 w-11 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-emerald-100/80 flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">
                  {meta?.paidFeesCount ?? 0} fee collections in {monthLabel}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 group-hover:underline">
                  Invoices <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Monthly Expenses */}
          <Card
            onClick={() => navigate('/expenses')}
            className="border-rose-200/80 bg-gradient-to-br from-rose-50/50 via-white to-white shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
          >
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
                      Monthly Expenses
                    </p>
                    {revenueVal > 0 && (
                      <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 tabular-nums">
                        {expenseRatioPct}% of rev
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-rose-600 tabular-nums">
                    {formatCurrency(expensesVal)}
                  </h3>
                </div>
                <div className="h-11 w-11 rounded-xl bg-rose-100/80 text-rose-600 flex items-center justify-center shrink-0">
                  <TrendingDown className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-rose-100/80 flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">
                  {meta?.expensesCount ?? 0} entries in {monthLabel}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-rose-600 group-hover:underline">
                  Expenses <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Net Remaining (Surplus / Deficit) */}
          <Card
            onClick={() => navigate('/ledger')}
            className={`shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group ${
              netIsPositive
                ? 'border-blue-200/80 bg-gradient-to-br from-blue-50/50 via-white to-white'
                : 'border-red-300 bg-gradient-to-br from-red-50/70 via-white to-white'
            }`}
          >
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className={`text-xs font-bold uppercase tracking-wider ${netIsPositive ? 'text-blue-700' : 'text-red-700'}`}>
                      Net Margin ({netIsPositive ? 'Surplus' : 'Deficit'})
                    </p>
                    {revenueVal > 0 && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                          netIsPositive ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {marginPct}% margin
                      </span>
                    )}
                  </div>
                  <h3 className={`text-2xl sm:text-3xl font-black tracking-tight tabular-nums ${netIsPositive ? 'text-blue-700' : 'text-red-600'}`}>
                    {formatCurrency(netVal)}
                  </h3>
                </div>
                <div
                  className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
                    netIsPositive ? 'bg-blue-100/80 text-blue-700' : 'bg-red-100 text-red-600'
                  }`}
                >
                  <Scale className="h-5 w-5" />
                </div>
              </div>
              <div className={`mt-4 pt-3 border-t flex items-center justify-between text-xs ${netIsPositive ? 'border-blue-100/80' : 'border-red-100'}`}>
                <span className="text-slate-600 font-medium">
                  Net balance for {monthLabel}
                </span>
                <span className={`inline-flex items-center gap-1 font-bold group-hover:underline ${netIsPositive ? 'text-blue-700' : 'text-red-600'}`}>
                  55/45 Ledger <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Charts Section */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Enrollment Trend (Area Chart) */}
        <Card className={`${canViewFinancials ? 'lg:col-span-2' : 'lg:col-span-3'} border-slate-200/80 shadow-xs bg-white`}>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-4.5 w-4.5 text-blue-600" />
                Monthly Student Admissions ({selectedYear})
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                New enrollments recorded per month (non-cumulative)
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                Total ({selectedYear}): <strong className="text-slate-900">{totalYearAdmissions}</strong>
              </span>
              {peakEnrollment.students > 0 && (
                <span className="rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                  Peak: <strong>{peakEnrollment.month} ({peakEnrollment.students})</strong>
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="h-72 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={enrollmentChart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="enrollmentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="month"
                  stroke="#94a3b8"
                  fontSize={11}
                  fontWeight={600}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(value) => [`${value} Students`, 'Admissions']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#1e293b',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#f8fafc',
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.15)',
                  }}
                  itemStyle={{ color: '#93c5fd', fontWeight: 700 }}
                  labelStyle={{ color: '#cbd5e1', marginBottom: '2px', fontWeight: 600 }}
                />
                <Area
                  type="monotone"
                  dataKey="students"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#enrollmentGrad)"
                  activeDot={{ r: 5, fill: '#2563eb', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Fee Revenue Stream Breakdown (Donut Chart) - Admin/Manager only */}
        {canViewFinancials && (
          <Card className="border-slate-200/80 shadow-xs bg-white flex flex-col">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <DollarSign className="h-4.5 w-4.5 text-emerald-600" />
                Revenue Streams
              </CardTitle>
              <p className="text-xs text-slate-500">Fee breakdown for {monthLabel}</p>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-between pt-4 pb-5">
              {revenueTotal === 0 ? (
                <div className="flex flex-col items-center justify-center text-center flex-1 py-10">
                  <div className="h-12 w-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-3">
                    <DollarSign className="h-6 w-6 text-slate-300" />
                  </div>
                  <p className="text-xs font-semibold text-slate-600">
                    No collections recorded yet
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    for {monthLabel}
                  </p>
                </div>
              ) : (
                <>
                  <div className="relative w-full h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={revenueChart.filter((r) => r.value > 0)}
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={76}
                          paddingAngle={3}
                          cornerRadius={4}
                          dataKey="value"
                        >
                          {revenueChart
                            .filter((r) => r.value > 0)
                            .map((entry) => {
                              const origIdx = revenueChart.findIndex((x) => x.name === entry.name);
                              return (
                                <Cell
                                  key={`cell-${entry.name}`}
                                  fill={PIE_COLORS[origIdx % PIE_COLORS.length]}
                                  stroke="none"
                                />
                              );
                            })}
                        </Pie>
                        <Tooltip
                          formatter={(value) => formatCurrency(Number(value))}
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderColor: '#1e293b',
                            borderRadius: '10px',
                            fontSize: '12px',
                            color: '#f8fafc',
                          }}
                          itemStyle={{ color: '#6ee7b7', fontWeight: 700 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Total
                      </span>
                      <span className="text-sm font-black text-slate-900 tabular-nums">
                        {formatCurrency(revenueTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Itemized Breakdown List */}
                  <div className="space-y-2 mt-3 pt-3 border-t border-slate-100">
                    {revenueChart.map((item, idx) => {
                      const pct = revenueTotal > 0 ? Math.round((item.value / revenueTotal) * 100) : 0;
                      return (
                        <div key={item.name} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                            />
                            <span className="text-slate-600 font-medium truncate">{item.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span className="font-bold text-slate-800">{formatCurrency(item.value)}</span>
                            <span className="text-[10px] font-semibold text-slate-400 w-8 text-right">
                              {pct}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Bottom Row: Attendance, Recent Activity Feed, Quick Shortcuts */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* Weekly Attendance (Bar Chart) */}
        <Card className="border-slate-200/80 shadow-xs bg-white">
          <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                Weekly Attendance
              </CardTitle>
              <p className="text-xs text-slate-500">Present vs absent overview</p>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] font-semibold">
              <span className="flex items-center gap-1 text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Present
              </span>
              <span className="flex items-center gap-1 text-rose-600">
                <span className="h-2 w-2 rounded-full bg-rose-500" /> Absent
              </span>
            </div>
          </CardHeader>
          <CardContent className="h-64 pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attendanceChart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="day"
                  stroke="#94a3b8"
                  fontSize={11}
                  fontWeight={600}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(241, 245, 249, 0.7)' }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#1e293b',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="present" name="Present" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={22} />
                <Bar dataKey="absent" name="Absent" fill="#f43f5e" radius={[5, 5, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Audit / Recent Activity Feed */}
        <Card className="border-slate-200/80 shadow-xs bg-white flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                Recent Activity
              </CardTitle>
              <p className="text-xs text-slate-500">Latest staff &amp; system actions</p>
            </div>
            {canViewFinancials && (
              <button
                onClick={() => navigate('/activity-logs')}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 transition-colors cursor-pointer"
              >
                <Activity className="h-3.5 w-3.5" />
                View All
              </button>
            )}
          </CardHeader>
          <CardContent className="flex-1 max-h-72 overflow-y-auto pt-4 space-y-3">
            {recentActivities.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-12">
                <FileCheck className="h-8 w-8 text-slate-300 mb-2" />
                <span className="text-xs text-slate-500 font-medium">No actions logged yet</span>
              </div>
            ) : (
              recentActivities.map((log) => {
                const displayUsername =
                  log.username ||
                  (log.userEmail ? log.userEmail.split('@')[0] : log.userName);
                return (
                  <div
                    key={log.id}
                    className="flex gap-3 p-2.5 rounded-xl bg-slate-50/70 border border-slate-100/80 hover:bg-slate-50 transition-colors text-xs"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100/70 text-blue-700">
                      <FileCheck className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-800 truncate">{log.action}</p>
                        <span className="text-[10px] font-medium text-slate-400 shrink-0 tabular-nums">
                          {new Date(log.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-600 line-clamp-1">{log.details}</p>
                      <span className="inline-block text-[10px] font-mono font-semibold text-blue-700">
                        @{displayUsername}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Quick Execution Panel */}
        <Card className="border-slate-200/80 shadow-xs bg-white md:col-span-2 lg:col-span-1">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold text-slate-900">
              Quick Actions
            </CardTitle>
            <p className="text-xs text-slate-500">Jump directly to daily workflows</p>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 pt-4">
            {shortcuts.map((item) => (
              <button
                key={item.title}
                onClick={() => navigate(item.href)}
                className="flex flex-col justify-between p-3.5 rounded-xl border border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-xs transition-all duration-200 group text-left cursor-pointer"
              >
                <div className="flex items-center justify-between w-full mb-2.5">
                  <div className={`h-9 w-9 rounded-lg border flex items-center justify-center transition-colors ${item.accent}`}>
                    {item.icon}
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800 leading-tight">{item.title}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">{item.subtitle}</div>
                </div>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
