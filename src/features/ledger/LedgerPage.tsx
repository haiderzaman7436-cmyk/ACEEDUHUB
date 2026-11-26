// ============================================================================
// ACE Educational Hub — Monthly Ledger & 55/45 Distribution Page
// ============================================================================

import { useEffect, useState } from 'react';
import {
  Scale,
  TrendingUp,
  Plus,
  Calendar,
  CreditCard,
  Building2,
  Users,
  Receipt,
  Trash2,
  Edit2,
  AlertCircle,
  PieChart,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import {
  fetchMonthlyLedger,
  deleteLedgerPayout,
  type MonthlyLedgerData,
  type LedgerPayout,
  type PartnerShareType,
} from './ledgerService';
import { AddPayoutModal } from './AddPayoutModal';
import { toast } from 'sonner';
import { createPortal } from 'react-dom';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function LedgerPage() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(MONTHS[now.getMonth()]);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const monthLabel = `${selectedMonth} ${selectedYear}`;

  const [data, setData] = useState<MonthlyLedgerData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'payouts' | 'income' | 'salaries' | 'expenses'>('payouts');

  // Modal states
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [targetPartner, setTargetPartner] = useState<PartnerShareType>('partner_55');
  const [editingPayout, setEditingPayout] = useState<LedgerPayout | null>(null);
  const [payoutToDelete, setPayoutToDelete] = useState<LedgerPayout | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadLedger = async () => {
    setIsLoading(true);
    try {
      const result = await fetchMonthlyLedger(monthLabel);
      setData(result);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load ledger statement for ' + monthLabel);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLedger();
  }, [monthLabel]);

  // Handle open add amount modal
  const handleOpenAddAmount = (partner: PartnerShareType) => {
    setTargetPartner(partner);
    setEditingPayout(null);
    setIsPayoutModalOpen(true);
  };

  const handleEditPayout = (payout: LedgerPayout) => {
    setEditingPayout(payout);
    setTargetPartner(payout.partner);
    setIsPayoutModalOpen(true);
  };

  const handleDeletePayout = async () => {
    if (!payoutToDelete) return;
    setIsDeleting(true);
    try {
      await deleteLedgerPayout(payoutToDelete.id);
      toast.success('Payout record deleted');
      setPayoutToDelete(null);
      loadLedger();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete payout record');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in gradient-mesh min-h-screen pb-12">
      <PageHeader
        title="Monthly Financial Ledger"
        description="Monthly income from collections minus operating expenses & salaries, split into 55% / 45% partner distribution."
        action={{
          label: 'Add Received Amount',
          icon: <Plus className="h-4 w-4" />,
          onClick: () => handleOpenAddAmount('partner_55'),
        }}
      />

      {/* Statement Month Selector Bar */}
      <Card className="border border-slate-200 shadow-sm bg-white">
        <CardContent className="p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Statement Accounting Period</h3>
              <p className="text-xs text-slate-400">
                Viewing accounts ledger for <span className="font-semibold text-slate-700">{monthLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <input
              type="number"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="h-9 w-24 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 text-center"
            />

            <Button
              variant="outline"
              size="sm"
              onClick={loadLedger}
              className="h-9 text-xs font-semibold"
            >
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Top 4 KPI Financial Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Income */}
        <Card className="border border-emerald-200/80 shadow-xs bg-gradient-to-br from-emerald-50/40 to-white relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center justify-between">
              <span>Total Monthly Income</span>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-emerald-700">
              {formatCurrency(data?.totalIncome || 0)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Realized from {data?.invoicesCount || 0} collections in {monthLabel}
            </p>
          </CardContent>
        </Card>

        {/* Monthly Expenses (Strictly from Expenses page) */}
        <Card className="border border-amber-200/80 shadow-xs bg-gradient-to-br from-amber-50/40 to-white relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center justify-between">
              <span>Monthly Expenses</span>
              <Building2 className="h-4 w-4 text-amber-600" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-amber-700">
              {formatCurrency(data?.generalExpensesTotal || 0)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {data?.expensesCount || 0} expenses recorded in {monthLabel}
            </p>
          </CardContent>
        </Card>

        {/* Teacher Salaries (Counted Separately) */}
        <Card className="border border-red-200/80 shadow-xs bg-gradient-to-br from-red-50/40 to-white relative overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold text-red-600 uppercase tracking-wider flex items-center justify-between">
              <span>Teacher Salaries</span>
              <Users className="h-4 w-4 text-red-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-red-600">
              {formatCurrency(data?.salariesTotal || 0)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {data?.salariesCount || 0} salary disbursements in {monthLabel}
            </p>
          </CardContent>
        </Card>

        {/* Net Remaining Balance */}
        <Card
          className={`border shadow-xs relative overflow-hidden ${
            (data?.netRemaining || 0) >= 0
              ? 'border-blue-200/80 bg-gradient-to-br from-blue-50/40 to-white'
              : 'border-rose-200/80 bg-gradient-to-br from-rose-50/40 to-white'
          }`}
        >
          <CardHeader className="pb-2">
            <CardTitle
              className={`text-xs font-bold uppercase tracking-wider flex items-center justify-between ${
                (data?.netRemaining || 0) >= 0 ? 'text-blue-700' : 'text-rose-700'
              }`}
            >
              <span>Net Remaining (Surplus)</span>
              <Scale className="h-4 w-4" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-black ${
                (data?.netRemaining || 0) >= 0 ? 'text-blue-700' : 'text-rose-700'
              }`}
            >
              {formatCurrency(data?.netRemaining || 0)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {(data?.netRemaining || 0) >= 0
                ? 'Divided into 55% / 45% distribution'
                : 'Deficit incurred — zero partner surplus'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 55% and 45% Partner Distribution Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <PieChart className="h-5 w-5 text-indigo-600" />
              Partner Distribution Shares (55% &amp; 45%)
            </h2>
            <p className="text-xs text-slate-500">
              Net surplus divided according to agreed partnership ratio. Click "Add Amount" to record withdrawals or received distributions.
            </p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* 55% Share Card */}
          <Card className="border-2 border-blue-500/30 shadow-md bg-white relative overflow-hidden rounded-2xl">
            <div className="h-2 w-full bg-blue-600" />
            <CardContent className="p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-100 text-blue-800">
                    55% Partner Share
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">Partner A</h3>
                </div>
                <Button
                  onClick={() => handleOpenAddAmount('partner_55')}
                  className="h-9 px-4 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs rounded-xl flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add Amount
                </Button>
              </div>

              {/* Share Breakdown Numbers */}
              <div className="grid grid-cols-3 gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-center">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Entitled (55%)</p>
                  <p className="text-sm font-black text-slate-800 mt-0.5">
                    {formatCurrency(data?.share55Entitled || 0)}
                  </p>
                </div>
                <div className="border-x border-slate-200">
                  <p className="text-[10px] font-bold uppercase text-blue-600">Total Received</p>
                  <p className="text-sm font-black text-blue-600 mt-0.5">
                    {formatCurrency(data?.share55Received || 0)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Balance Due</p>
                  <p
                    className={`text-sm font-black mt-0.5 ${
                      (data?.share55Remaining || 0) <= 0 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {formatCurrency(Math.max(0, data?.share55Remaining || 0))}
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Prorated Payout Status</span>
                  <span className="font-bold text-slate-700">
                    {(data?.share55Entitled || 0) > 0
                      ? `${Math.min(
                          100,
                          Math.round(((data?.share55Received || 0) / (data?.share55Entitled || 1)) * 100)
                        )}%`
                      : '0%'}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-500 rounded-full"
                    style={{
                      width: `${
                        (data?.share55Entitled || 0) > 0
                          ? Math.min(
                              100,
                              Math.round(((data?.share55Received || 0) / (data?.share55Entitled || 1)) * 100)
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 45% Share Card */}
          <Card className="border-2 border-indigo-500/30 shadow-md bg-white relative overflow-hidden rounded-2xl">
            <div className="h-2 w-full bg-indigo-600" />
            <CardContent className="p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-indigo-100 text-indigo-800">
                    45% Partner Share
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">Partner B</h3>
                </div>
                <Button
                  onClick={() => handleOpenAddAmount('partner_45')}
                  className="h-9 px-4 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs rounded-xl flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add Amount
                </Button>
              </div>

              {/* Share Breakdown Numbers */}
              <div className="grid grid-cols-3 gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-center">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Entitled (45%)</p>
                  <p className="text-sm font-black text-slate-800 mt-0.5">
                    {formatCurrency(data?.share45Entitled || 0)}
                  </p>
                </div>
                <div className="border-x border-slate-200">
                  <p className="text-[10px] font-bold uppercase text-indigo-600">Total Received</p>
                  <p className="text-sm font-black text-indigo-600 mt-0.5">
                    {formatCurrency(data?.share45Received || 0)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Balance Due</p>
                  <p
                    className={`text-sm font-black mt-0.5 ${
                      (data?.share45Remaining || 0) <= 0 ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {formatCurrency(Math.max(0, data?.share45Remaining || 0))}
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Prorated Payout Status</span>
                  <span className="font-bold text-slate-700">
                    {(data?.share45Entitled || 0) > 0
                      ? `${Math.min(
                          100,
                          Math.round(((data?.share45Received || 0) / (data?.share45Entitled || 1)) * 100)
                        )}%`
                      : '0%'}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-500 rounded-full"
                    style={{
                      width: `${
                        (data?.share45Entitled || 0) > 0
                          ? Math.min(
                              100,
                              Math.round(((data?.share45Received || 0) / (data?.share45Entitled || 1)) * 100)
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Breakdown Navigation Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('payouts')}
          className={`py-2.5 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'payouts'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <CreditCard className="h-4 w-4" />
          Partner Received Amounts Log ({data?.payouts.length || 0})
        </button>

        <button
          onClick={() => setActiveTab('income')}
          className={`py-2.5 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'income'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Receipt className="h-4 w-4" />
          Month Fee Collections ({data?.invoicesCount || 0})
        </button>

        <button
          onClick={() => setActiveTab('salaries')}
          className={`py-2.5 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'salaries'
              ? 'border-red-600 text-red-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="h-4 w-4" />
          Teacher Salaries Paid ({data?.salariesCount || 0})
        </button>

        <button
          onClick={() => setActiveTab('expenses')}
          className={`py-2.5 px-4 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'expenses'
              ? 'border-amber-600 text-amber-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building2 className="h-4 w-4" />
          General Expenses ({data?.expensesCount || 0})
        </button>
      </div>

      {/* Tab 1: Payouts Log */}
      {activeTab === 'payouts' && (
        <Card className="border border-slate-200 shadow-sm overflow-hidden bg-white">
          <CardHeader className="p-4 bg-slate-50/50 border-b border-slate-100 flex flex-row items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Disbursements &amp; Received Amount History ({monthLabel})
            </CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleOpenAddAmount('partner_55')}
              className="h-8 text-xs font-bold text-blue-600 border-blue-200 hover:bg-blue-50"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add Amount
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="py-10 text-center text-slate-400 text-xs">Loading payouts...</div>
            ) : (data?.payouts.length || 0) === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No received amounts or payouts recorded yet for {monthLabel}. Click "Add Amount" above to log a payout.
              </div>
            ) : (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Partner</th>
                      <th className="py-3 px-4">Share Ratio</th>
                      <th className="py-3 px-4 text-right">Received Amount</th>
                      <th className="py-3 px-4">Payment Method</th>
                      <th className="py-3 px-4">Notes / Reference</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.payouts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-700">{p.date}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{p.partnerName}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black ${
                              p.partner === 'partner_55'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            {p.partner === 'partner_55' ? '55% Share' : '45% Share'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-black text-emerald-700">
                          {formatCurrency(p.amount)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 capitalize">
                          {p.paymentMethod.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-slate-500 max-w-xs truncate">
                          {p.notes || '—'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditPayout(p)}
                              className="h-7 w-7 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                              title="Edit Received Amount"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setPayoutToDelete(p)}
                              className="h-7 w-7 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
                              title="Delete Payout"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 2: Income Receipts (Paid Invoices) */}
      {activeTab === 'income' && (
        <Card className="border border-slate-200 shadow-sm overflow-hidden bg-white">
          <CardHeader className="p-4 bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Fee Collections for {monthLabel} (Total: {formatCurrency(data?.totalIncome || 0)})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {(data?.invoices.length || 0) === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                No fee collections recorded for {monthLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Invoice No</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4 text-right">Paid Amount</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-bold text-blue-600">{inv.invoiceNumber}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{inv.studentName}</td>
                        <td className="py-3 px-4 text-slate-600">{inv.className}</td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">
                          {formatCurrency(inv.paidAmount || 0)}
                        </td>
                        <td className="py-3 px-4 text-slate-500">{inv.dueDate}</td>
                        <td className="py-3 px-4 capitalize">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {inv.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 3: Salaries */}
      {activeTab === 'salaries' && (
        <Card className="border border-slate-200 shadow-sm overflow-hidden bg-white">
          <CardHeader className="p-4 bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-red-600">
              Staff Salary Disbursements for {monthLabel} (Total: {formatCurrency(data?.salariesTotal || 0)})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {(data?.salaries.length || 0) === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                No salary disbursements recorded for {monthLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Receipt No</th>
                      <th className="py-3 px-4">Teacher / Staff</th>
                      <th className="py-3 px-4 text-right">Basic Salary</th>
                      <th className="py-3 px-4 text-right">Net Disbursed</th>
                      <th className="py-3 px-4">Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.salaries.map((sal) => (
                      <tr key={sal.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-bold text-red-500">{sal.receiptNumber}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{sal.teacherName}</td>
                        <td className="py-3 px-4 text-right text-slate-600">
                          {formatCurrency(sal.basicSalary)}
                        </td>
                        <td className="py-3 px-4 text-right font-black text-slate-900">
                          {formatCurrency(sal.netSalary)}
                        </td>
                        <td className="py-3 px-4 text-slate-500 capitalize">
                          {sal.paymentMethod.replace('_', ' ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 4: General Expenses */}
      {activeTab === 'expenses' && (
        <Card className="border border-slate-200 shadow-sm overflow-hidden bg-white">
          <CardHeader className="p-4 bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-amber-700">
              General Operating Expenses for {monthLabel} (Total: {formatCurrency(data?.generalExpensesTotal || 0)})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {(data?.expenses.length || 0) === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                No general expenses recorded for {monthLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Title / Purpose</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4">Payment Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data?.expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 text-slate-600">{exp.date}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{exp.description}</td>
                        <td className="py-3 px-4 capitalize">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-black text-red-600">
                          {formatCurrency(exp.amount)}
                        </td>
                        <td className="py-3 px-4 text-slate-500 capitalize">
                          {(exp.paymentMethod || 'cash').replace('_', ' ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Payout Modal */}
      {isPayoutModalOpen && (
        <AddPayoutModal
          isOpen={isPayoutModalOpen}
          monthLabel={monthLabel}
          defaultPartner={targetPartner}
          entitledAmount={
            targetPartner === 'partner_55' ? data?.share55Entitled : data?.share45Entitled
          }
          remainingAmount={
            targetPartner === 'partner_55' ? data?.share55Remaining : data?.share45Remaining
          }
          initialData={editingPayout}
          onClose={() => {
            setIsPayoutModalOpen(false);
            setEditingPayout(null);
          }}
          onSuccess={() => {
            loadLedger();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {payoutToDelete &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 text-center space-y-4">
              <div className="h-12 w-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <AlertCircle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Payout Record?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Are you sure you want to remove the received amount of{' '}
                  <span className="font-bold text-slate-800">
                    {formatCurrency(payoutToDelete.amount)}
                  </span>{' '}
                  for <span className="font-bold text-slate-800">{payoutToDelete.partnerName}</span>?
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPayoutToDelete(null)}
                  disabled={isDeleting}
                  className="h-9 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDeletePayout}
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
