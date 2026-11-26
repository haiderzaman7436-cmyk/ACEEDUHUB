// ============================================================================
// ACE Educational Hub — Charity & Scholarship Management Page
// Completely standalone — zero link to student invoicing / billing
// ============================================================================

import { useEffect, useState, useMemo } from 'react';
import {
  Heart,
  Plus,
  Search,
  DollarSign,
  Users,
  Sparkles,
  Trash2,
  Edit2,
  Phone,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency, formatNumber } from '@/lib/utils';
import {
  getCharityRecords,
  deleteCharityRecord,
  type CharityRecord,
} from './charityService';
import { CharityModal } from './CharityModal';
import { toast } from 'sonner';
import { createPortal } from 'react-dom';

export default function CharityPage() {
  const [records, setRecords] = useState<CharityRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  );
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CharityRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<CharityRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const data = await getCharityRecords();
      setRecords(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load charity records');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      // Month filter
      if (!showAllMonths && selectedMonth) {
        if ((rec.month || '').trim().toLowerCase() !== selectedMonth.trim().toLowerCase()) {
          return false;
        }
      }

      // Category filter
      if (selectedCategory !== 'all') {
        if (rec.category !== selectedCategory) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const sName = (rec.studentName || '').toLowerCase();
        const gName = (rec.guardianName || '').toLowerCase();
        const cName = (rec.className || '').toLowerCase();
        const phone = (rec.phone || '').toLowerCase();
        const reason = (rec.reason || '').toLowerCase();

        return (
          sName.includes(q) ||
          gName.includes(q) ||
          cName.includes(q) ||
          phone.includes(q) ||
          reason.includes(q)
        );
      }

      return true;
    });
  }, [records, selectedMonth, showAllMonths, selectedCategory, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const monthLower = selectedMonth.trim().toLowerCase();
    const currentMonthRecords = records.filter(
      (r) => (r.month || '').trim().toLowerCase() === monthLower
    );

    const monthTotal = currentMonthRecords.reduce((sum, r) => sum + r.amount, 0);
    const allTimeTotal = records.reduce((sum, r) => sum + r.amount, 0);
    const uniqueStudents = new Set(records.map((r) => r.studentName.toLowerCase().trim())).size;
    const avgAid = records.length > 0 ? Math.round(allTimeTotal / records.length) : 0;

    return {
      monthTotal,
      currentMonthCount: currentMonthRecords.length,
      allTimeTotal,
      totalGrants: records.length,
      uniqueStudents,
      avgAid,
    };
  }, [records, selectedMonth]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  // Delete handler
  const handleDelete = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      await deleteCharityRecord(recordToDelete.id);
      toast.success(`Charity record for ${recordToDelete.studentName} deleted`);
      setRecordToDelete(null);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete record');
    } finally {
      setIsDeleting(false);
    }
  };

  // Month selector options
  const monthOptions = useMemo(() => {
    const list: string[] = [];
    const now = new Date();
    for (let i = -12; i <= 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      list.push(d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
    }
    return list;
  }, []);

  return (
    <div className="space-y-6 animate-fade-in gradient-mesh min-h-screen pb-10">
      <PageHeader
        title="Student Charity & Scholarships"
        description="Standalone aid management for needy students, orphans, and academic scholarship recipients."
        action={{
          label: 'Add Student Charity',
          icon: <Plus className="h-4 w-4" />,
          onClick: () => {
            setEditingRecord(null);
            setIsModalOpen(true);
          },
        }}
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Month Charity */}
        <Card className="border border-rose-200/70 shadow-xs bg-gradient-to-br from-rose-50/50 to-white relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-rose-600 uppercase tracking-wider flex items-center justify-between">
              <span>{showAllMonths ? 'Total Filtered Aid' : `${selectedMonth} Aid`}</span>
              <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-rose-700">
              {formatCurrency(showAllMonths ? filteredRecords.reduce((s, r) => s + r.amount, 0) : stats.monthTotal)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {showAllMonths ? `${filteredRecords.length} grants displayed` : `${stats.currentMonthCount} grants disbursed in ${selectedMonth}`}
            </p>
          </CardContent>
        </Card>

        {/* All-Time Disbursed */}
        <Card className="border border-slate-200 shadow-xs bg-white relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Lifetime Charity Total</span>
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-slate-900">
              {formatCurrency(stats.allTimeTotal)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Across {stats.totalGrants} total disbursements
            </p>
          </CardContent>
        </Card>

        {/* Beneficiaries Count */}
        <Card className="border border-slate-200 shadow-xs bg-white relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Students Supported</span>
              <Users className="h-4 w-4 text-blue-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-blue-600">
              {formatNumber(stats.uniqueStudents)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Distinct beneficiary student profiles
            </p>
          </CardContent>
        </Card>

        {/* Average Grant */}
        <Card className="border border-slate-200 shadow-xs bg-white relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Average Aid Amount</span>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-amber-600">
              {formatCurrency(stats.avgAid)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Average grant per disbursement
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Control Bar */}
      <Card className="border border-slate-200 shadow-sm bg-white">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          {/* Search */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search student, father name, class, contact, reason..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9 text-xs rounded-xl"
            />
          </div>

          {/* Month & Category filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Show All Months Toggle */}
            <Button
              type="button"
              variant={showAllMonths ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setShowAllMonths(!showAllMonths);
                setCurrentPage(1);
              }}
              className={`h-9 text-xs rounded-xl ${showAllMonths ? 'bg-rose-600 hover:bg-rose-700 text-white font-bold' : ''}`}
            >
              All Time
            </Button>

            {!showAllMonths && (
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
            >
              <option value="all">All Aid Categories</option>
              <option value="fee_support">Monthly Fee Support</option>
              <option value="orphan_fund">Orphan Support Fund</option>
              <option value="full_scholarship">Full Scholarship</option>
              <option value="books_uniform">Books &amp; Uniforms</option>
              <option value="other">General Relief</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Main Table */}
      <Card className="border border-slate-200 shadow-sm overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4">Student &amp; Guardian</th>
                <th className="py-3.5 px-4">Class</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4 text-right">Charity Amount</th>
                <th className="py-3.5 px-4">Month &amp; Date</th>
                <th className="py-3.5 px-4">Category &amp; Reason</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
                      <span>Loading charity records...</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="flex flex-col items-center gap-2 max-w-sm mx-auto text-slate-400">
                      <Heart className="h-10 w-10 text-rose-200" />
                      <p className="font-semibold text-slate-700 text-sm">No Charity Records Found</p>
                      <p className="text-xs text-slate-400">
                        {searchQuery
                          ? 'No records match your search query.'
                          : `No charity grants recorded for ${showAllMonths ? 'this selection' : selectedMonth}.`}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingRecord(null);
                          setIsModalOpen(true);
                        }}
                        className="mt-2 text-rose-600 border-rose-200 hover:bg-rose-50"
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Record First Charity Grant
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/50 transition-colors">
                    {/* Student Name */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{rec.studentName}</div>
                      {rec.guardianName && (
                        <div className="text-[11px] text-slate-400">S/D of {rec.guardianName}</div>
                      )}
                    </td>

                    {/* Class */}
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md font-semibold text-[11px] bg-slate-100 text-slate-700 border border-slate-200">
                        {rec.className}
                      </span>
                    </td>

                    {/* Contact */}
                    <td className="py-3 px-4 text-slate-600">
                      {rec.phone ? (
                        <span className="flex items-center gap-1 font-mono text-[11px]">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {rec.phone}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>

                    {/* Amount */}
                    <td className="py-3 px-4 text-right">
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-xs">
                        {formatCurrency(rec.amount)}
                      </span>
                    </td>

                    {/* Month & Date */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-700">{rec.month || '—'}</div>
                      <div className="text-[11px] text-slate-400">{rec.date}</div>
                    </td>

                    {/* Category & Reason */}
                    <td className="py-3 px-4 max-w-[200px]">
                      <div className="font-semibold text-slate-800 capitalize truncate">
                        {(rec.category || 'Fee Support').replace('_', ' ')}
                      </div>
                      {rec.reason ? (
                        <div className="text-[11px] text-slate-500 truncate" title={rec.reason}>
                          {rec.reason}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-300 italic">No notes</div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">
                      {rec.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Active
                        </span>
                      ) : rec.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                          Disbursed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          <Clock className="h-3 w-3" />
                          Paused
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingRecord(rec);
                            setIsModalOpen(true);
                          }}
                          className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                          title="Edit Record"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRecordToDelete(rec)}
                          className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete Record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {filteredRecords.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 border-t border-slate-100 text-xs text-slate-500">
            <div>
              Showing <span className="font-bold text-slate-700">{(currentPage - 1) * pageSize + 1}</span> to{' '}
              <span className="font-bold text-slate-700">
                {Math.min(currentPage * pageSize, filteredRecords.length)}
              </span>{' '}
              of <span className="font-bold text-slate-700">{filteredRecords.length}</span> charity records
            </div>

            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700"
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="h-8 w-8 p-0"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 font-bold text-slate-700">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 p-0"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <CharityModal
          isOpen={isModalOpen}
          initialData={editingRecord}
          onClose={() => {
            setIsModalOpen(false);
            setEditingRecord(null);
          }}
          onSuccess={() => {
            loadData();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {recordToDelete &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 text-center space-y-4">
              <div className="h-12 w-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Charity Record?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Are you sure you want to remove the charity record of{' '}
                  <span className="font-bold text-slate-800">{recordToDelete.studentName}</span> ({formatCurrency(recordToDelete.amount)})?
                  This action cannot be undone.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRecordToDelete(null)}
                  disabled={isDeleting}
                  className="h-9 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="h-9 text-xs font-bold"
                >
                  {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
