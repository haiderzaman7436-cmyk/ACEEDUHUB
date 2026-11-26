// ============================================================================
// ACE Educational Hub — Recent Activity & Audit Trail Page
// Displays comprehensive user activity logs: Who did what, when, and full details
// ============================================================================

import { useEffect, useState, useMemo } from 'react';
import {
  Activity,
  Search,
  RefreshCw,
  Layers,
  Clock,
  AlertCircle,
  FileText,
  DollarSign,
  GraduationCap,
  Users,
  Building2,
  Scale,
  Heart,
  Package,
  Receipt,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { getActivityLogs } from './activityService';
import type { ActivityLog } from '@/types';

const MODULE_OPTIONS = [
  { value: '', label: 'All Modules' },
  { value: 'Students', label: 'Students' },
  { value: 'Invoices', label: 'Invoices & Billing' },
  { value: 'Fees', label: 'Fee Collections' },
  { value: 'Expenses', label: 'Expenses' },
  { value: 'Ledger', label: 'Financial Ledger' },
  { value: 'Charity', label: 'Student Charity' },
  { value: 'Teachers', label: 'Teachers & Staff' },
  { value: 'Salaries', label: 'Staff Salaries' },
  { value: 'Inventory', label: 'Inventory' },
  { value: 'Exams', label: 'Examinations' },
  { value: 'Auth', label: 'Logins & Auth' },
];

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModule, setSelectedModule] = useState('');
  const [selectedUser, setSelectedUser] = useState('');
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null);

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const data = await getActivityLogs(400);
      setLogs(data);
    } catch (err) {
      console.error('Failed to load activity logs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  // Extract unique users
  const uniqueUsers = useMemo(() => {
    const map = new Map<string, { username: string; email: string }>();
    logs.forEach((l) => {
      const uname = l.username || (l.userEmail ? l.userEmail.split('@')[0] : l.userName);
      const key = l.userEmail || uname || l.userId;
      if (key && !map.has(key)) {
        map.set(key, { username: uname, email: l.userEmail || '' });
      }
    });
    return Array.from(map.entries()).map(([key, val]) => ({
      key,
      label: val.email ? `@${val.username} (${val.email})` : `@${val.username}`,
    }));
  }, [logs]);

  // Filtered Logs
  const filteredLogs = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;
    const monthStart = todayStart - 30 * 24 * 60 * 60 * 1000;

    return logs.filter((log) => {
      // Time filter
      const t = log.timestamp.getTime();
      if (timeFilter === 'today' && t < todayStart) return false;
      if (timeFilter === 'week' && t < weekStart) return false;
      if (timeFilter === 'month' && t < monthStart) return false;

      // Module filter
      if (selectedModule && !log.module.toLowerCase().includes(selectedModule.toLowerCase())) {
        return false;
      }

      // User filter
      if (selectedUser) {
        const uMatch =
          log.userEmail?.toLowerCase() === selectedUser.toLowerCase() ||
          log.username?.toLowerCase() === selectedUser.toLowerCase() ||
          log.userName?.toLowerCase() === selectedUser.toLowerCase() ||
          log.userId === selectedUser;
        if (!uMatch) return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesAction = log.action.toLowerCase().includes(q);
        const matchesDetails = log.details.toLowerCase().includes(q);
        const matchesUser =
          (log.username || '').toLowerCase().includes(q) ||
          log.userName.toLowerCase().includes(q) ||
          (log.userEmail || '').toLowerCase().includes(q);
        const matchesMod = log.module.toLowerCase().includes(q);
        if (!matchesAction && !matchesDetails && !matchesUser && !matchesMod) {
          return false;
        }
      }

      return true;
    });
  }, [logs, searchQuery, selectedModule, selectedUser, timeFilter]);

  // KPI Calculations
  const stats = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayCount = logs.filter((l) => l.timestamp.getTime() >= todayStart).length;
    const userCount = new Set(logs.map((l) => l.username || l.userEmail || l.userName)).size;

    // Most active module
    const modCounts: Record<string, number> = {};
    logs.forEach((l) => {
      modCounts[l.module] = (modCounts[l.module] || 0) + 1;
    });
    let topMod = 'None';
    let topModCount = 0;
    Object.entries(modCounts).forEach(([mod, count]) => {
      if (count > topModCount) {
        topModCount = count;
        topMod = mod;
      }
    });

    return {
      total: logs.length,
      today: todayCount,
      users: userCount,
      topModule: topMod,
    };
  }, [logs]);

  return (
    <div className="space-y-6 animate-fade-in gradient-mesh min-h-screen pb-12">
      <PageHeader
        title="Audit Logs & Recent Activity"
        description="Complete tracking record of all tasks and changes performed by administrators, managers, and staff with exact timestamps."
        action={{
          label: 'Refresh Logs',
          icon: <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />,
          onClick: loadLogs,
        }}
      />

      {/* Top 4 KPI Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-slate-200 shadow-xs bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>Total Logged Actions</span>
              <Activity className="h-4 w-4 text-blue-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-slate-900">{stats.total}</div>
            <p className="text-[11px] text-slate-400 mt-1">Recorded across all modules</p>
          </CardContent>
        </Card>

        <Card className="border border-emerald-200/80 shadow-xs bg-gradient-to-br from-emerald-50/40 to-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center justify-between">
              <span>Actions Today</span>
              <Clock className="h-4 w-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-emerald-700">{stats.today}</div>
            <p className="text-[11px] text-slate-500 mt-1">Tasks executed in the last 24 hours</p>
          </CardContent>
        </Card>

        <Card className="border border-indigo-200/80 shadow-xs bg-gradient-to-br from-indigo-50/40 to-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-indigo-700 uppercase tracking-wider flex items-center justify-between">
              <span>Active Usernames</span>
              <Users className="h-4 w-4 text-indigo-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-indigo-700">{stats.users}</div>
            <p className="text-[11px] text-slate-500 mt-1">Distinct accounts recorded in history</p>
          </CardContent>
        </Card>

        <Card className="border border-purple-200/80 shadow-xs bg-gradient-to-br from-purple-50/40 to-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-purple-700 uppercase tracking-wider flex items-center justify-between">
              <span>Most Active Module</span>
              <Layers className="h-4 w-4 text-purple-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-purple-700 capitalize">{stats.topModule}</div>
            <p className="text-[11px] text-slate-500 mt-1">Highest frequency of operations</p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter Toolbar */}
      <Card className="border border-slate-200 shadow-sm bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
            {/* Search Input */}
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search action, username, details..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-10 border-slate-200 text-xs rounded-xl"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              {/* Module Filter */}
              <select
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {MODULE_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              {/* User Filter */}
              <select
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[200px] truncate cursor-pointer"
              >
                <option value="">All Usernames</option>
                {uniqueUsers.map((u) => (
                  <option key={u.key} value={u.key}>
                    {u.label}
                  </option>
                ))}
              </select>

              {/* Time Span Filter */}
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                {(['all', 'today', 'week', 'month'] as const).map((period) => (
                  <button
                    key={period}
                    onClick={() => setTimeFilter(period)}
                    className={`px-3 py-1.5 rounded-lg capitalize transition-all ${
                      timeFilter === period
                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Activity Log Table / Feed */}
      <Card className="border border-slate-200 shadow-sm bg-white overflow-hidden">
        <CardHeader className="p-4 bg-slate-50/50 border-b border-slate-100 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-600" />
              Activity Feed ({filteredLogs.length} Records)
            </CardTitle>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Showing real-time audit trail logs sorted from most recent to oldest
            </p>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-20 text-center space-y-3">
              <RefreshCw className="h-8 w-8 text-blue-600 animate-spin mx-auto" />
              <p className="text-xs text-slate-400 font-medium">Loading recent activities...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <AlertCircle className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No activities found</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                No matching log entries found for the selected filters. Try broadening your search or filter options.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4 whitespace-nowrap">Date &amp; Time</th>
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4">Action Performed</th>
                    <th className="py-3 px-4 min-w-[280px]">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((log) => {
                    const relativeTime = getRelativeTimeString(log.timestamp);
                    const formattedDateTime = formatFullDateTime(log.timestamp);
                    const activeUsername = log.username || (log.userEmail ? log.userEmail.split('@')[0] : log.userName);
                    const initials = getInitials(activeUsername);

                    return (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                        onClick={() => setSelectedLog(log)}
                      >
                        {/* Date & Time */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{formattedDateTime}</div>
                          <div className="text-[10px] text-blue-600 font-medium flex items-center gap-1 mt-0.5">
                            <Clock className="h-3 w-3" />
                            {relativeTime}
                          </div>
                        </td>

                        {/* Username */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs font-mono">
                              {initials}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 font-mono flex items-center gap-1.5">
                                <span className="text-blue-700">@{activeUsername}</span>
                                {log.userRole && (
                                  <span className="inline-block px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-100 text-slate-600 uppercase font-sans">
                                    {log.userRole}
                                  </span>
                                )}
                              </div>
                              {log.userEmail && (
                                <div className="text-[10px] text-slate-400 font-mono">{log.userEmail}</div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Module Badge */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <ModuleBadge module={log.module} />
                        </td>

                        {/* Action Performed */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-bold text-slate-800 bg-slate-100/70 px-2.5 py-1 rounded-lg">
                            {log.action}
                          </span>
                        </td>

                        {/* Details */}
                        <td className="py-3.5 px-4 text-slate-600">
                          <div className="line-clamp-2 text-slate-700 font-medium leading-relaxed">
                            {log.details}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <Card className="w-full max-w-lg border-slate-200 shadow-xl bg-white animate-scale-in">
            <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold text-slate-800">Activity Log Details</CardTitle>
                  <p className="text-[10px] text-slate-400">ID: {selectedLog.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Username</span>
                  <p className="font-bold text-blue-700 font-mono mt-0.5">
                    @{selectedLog.username || (selectedLog.userEmail ? selectedLog.userEmail.split('@')[0] : selectedLog.userName)}
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono">{selectedLog.userEmail || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Date &amp; Time</span>
                  <p className="font-bold text-slate-800 mt-0.5">{formatFullDateTime(selectedLog.timestamp)}</p>
                  <p className="text-[10px] text-blue-600 font-medium mt-0.5">
                    {getRelativeTimeString(selectedLog.timestamp)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Module</span>
                  <div className="mt-1">
                    <ModuleBadge module={selectedLog.module} />
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Action</span>
                  <p className="font-bold text-slate-900 mt-0.5">{selectedLog.action}</p>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Detailed Description</span>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-slate-700 leading-relaxed font-mono whitespace-pre-wrap">
                  {selectedLog.details}
                </div>
              </div>

              {selectedLog.entityId && (
                <div className="flex justify-between items-center text-[11px] text-slate-400 pt-2 border-t border-slate-100">
                  <span>Entity ID: <code className="font-mono text-slate-600">{selectedLog.entityId}</code></span>
                  {selectedLog.entityType && (
                    <span>Type: <code className="font-mono text-slate-600">{selectedLog.entityType}</code></span>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)} className="h-8 text-xs font-semibold">
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

// ── Helper Components ────────────────────────────────────────────────────────

function ModuleBadge({ module }: { module: string }) {
  const m = module.toLowerCase();
  if (m.includes('student')) {
    return (
      <Badge className="bg-blue-50 text-blue-700 border-blue-200 font-semibold gap-1">
        <GraduationCap className="h-3 w-3" /> Students
      </Badge>
    );
  }
  if (m.includes('invoice') || m.includes('bill')) {
    return (
      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold gap-1">
        <Receipt className="h-3 w-3" /> Invoices
      </Badge>
    );
  }
  if (m.includes('fee')) {
    return (
      <Badge className="bg-teal-50 text-teal-700 border-teal-200 font-semibold gap-1">
        <DollarSign className="h-3 w-3" /> Fees
      </Badge>
    );
  }
  if (m.includes('expense')) {
    return (
      <Badge className="bg-red-50 text-red-700 border-red-200 font-semibold gap-1">
        <Building2 className="h-3 w-3" /> Expenses
      </Badge>
    );
  }
  if (m.includes('ledger')) {
    return (
      <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold gap-1">
        <Scale className="h-3 w-3" /> Ledger
      </Badge>
    );
  }
  if (m.includes('charity')) {
    return (
      <Badge className="bg-rose-50 text-rose-700 border-rose-200 font-semibold gap-1">
        <Heart className="h-3 w-3" /> Charity
      </Badge>
    );
  }
  if (m.includes('teacher') || m.includes('salary') || m.includes('staff')) {
    return (
      <Badge className="bg-purple-50 text-purple-700 border-purple-200 font-semibold gap-1">
        <Users className="h-3 w-3" /> Staff
      </Badge>
    );
  }
  if (m.includes('inventory')) {
    return (
      <Badge className="bg-cyan-50 text-cyan-700 border-cyan-200 font-semibold gap-1">
        <Package className="h-3 w-3" /> Inventory
      </Badge>
    );
  }
  return (
    <Badge className="bg-slate-100 text-slate-700 border-slate-200 font-semibold gap-1">
      <FileText className="h-3 w-3" /> {module || 'System'}
    </Badge>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (name[0] || 'U').toUpperCase();
}

function formatFullDateTime(d: Date): string {
  return d.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function getRelativeTimeString(d: Date): string {
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString('en-PK', { day: '2-digit', month: 'short' });
}
