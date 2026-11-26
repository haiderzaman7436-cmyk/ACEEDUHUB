// ============================================================================
// ACE Educational Hub — Ledger Service (Firestore)
// Calculates Monthly Income (Fee Collections) minus Monthly Expenses (Salaries + General Expenses),
// calculates 55% / 45% partner distributions, and manages received amount payouts.
// ============================================================================

import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getInvoicesByMonth } from '@/features/fees/feeService';
import { getExpensesByMonth } from '@/features/expenses/expenseService';
import { getSalaryPayments } from '@/features/teachers/salaryService';
import type { Invoice, Expense, SalaryPayment } from '@/types';

export type PartnerShareType = 'partner_55' | 'partner_45';

export interface LedgerPayout {
  id: string;
  month: string; // e.g. "November 2026"
  year: number; // 2026
  monthName: string; // "November"
  partner: PartnerShareType;
  partnerName: string; // e.g. "Partner A (55%)"
  amount: number; // Received / Withdrawn Amount
  date: string; // YYYY-MM-DD
  paymentMethod: string; // "cash" | "bank_transfer" | "cheque" | "online"
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  createdByName?: string;
}

export interface MonthlyLedgerData {
  monthLabel: string;
  monthName: string;
  year: number;
  // Income
  totalIncome: number;
  invoicesCount: number;
  invoices: Invoice[];
  // Expenses
  salariesTotal: number;
  salariesCount: number;
  salaries: SalaryPayment[];
  generalExpensesTotal: number;
  expensesCount: number;
  expenses: Expense[];
  totalExpenses: number;
  // Net
  netRemaining: number;
  isSurplus: boolean;
  // 55% Share
  share55Entitled: number;
  share55Received: number;
  share55Remaining: number;
  // 45% Share
  share45Entitled: number;
  share45Received: number;
  share45Remaining: number;
  // Payouts
  payouts: LedgerPayout[];
}

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (val && typeof (val as Timestamp).toDate === 'function') return (val as Timestamp).toDate();
  return new Date(val as string);
}

// ── Ledger Payouts CRUD ──────────────────────────────────────────────────────

export async function getLedgerPayouts(monthLabel?: string): Promise<LedgerPayout[]> {
  const snap = await getDocs(collection(db, 'ledgerPayouts'));
  const all = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      amount: Number(data.amount) || 0,
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    } as LedgerPayout;
  });

  const sorted = all.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  if (!monthLabel) return sorted;
  const lower = monthLabel.trim().toLowerCase();
  return sorted.filter((p) => (p.month || '').trim().toLowerCase() === lower);
}

export async function addLedgerPayout(
  data: Omit<LedgerPayout, 'id' | 'createdAt' | 'updatedAt'>,
  userId: string,
  userName: string,
): Promise<LedgerPayout> {
  const newId = 'pay-' + Math.random().toString(36).substring(2, 9);
  const now = new Date();

  const record: LedgerPayout = {
    ...data,
    id: newId,
    createdAt: now,
    updatedAt: now,
    createdBy: userId,
    createdByName: userName,
  };

  await setDoc(doc(db, 'ledgerPayouts', newId), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return record;
}

export async function updateLedgerPayout(
  id: string,
  updates: Partial<Omit<LedgerPayout, 'id' | 'createdAt' | 'updatedAt'>>,
): Promise<void> {
  await updateDoc(doc(db, 'ledgerPayouts', id), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteLedgerPayout(id: string): Promise<void> {
  await deleteDoc(doc(db, 'ledgerPayouts', id));
}

// ── Fetch & Compute Monthly Ledger Summary ───────────────────────────────────

export async function fetchMonthlyLedger(monthLabel: string): Promise<MonthlyLedgerData> {
  const parts = monthLabel.trim().split(/\s+/);
  const monthName = parts[0] || 'November';
  const year = parseInt(parts[1], 10) || new Date().getFullYear();

  // 1. Fetch Invoices for this month
  const invoices = await getInvoicesByMonth(monthLabel);
  // Realized income = sum of paid amounts on invoices belonging to this month
  const totalIncome = invoices.reduce((sum, inv) => sum + (Number(inv.paidAmount) || 0), 0);

  // 2. Fetch General Expenses for this month
  const expenses = await getExpensesByMonth(monthLabel);
  const generalExpensesTotal = expenses.reduce((sum, exp) => sum + (Number(exp.amount) || 0), 0);

  // 3. Fetch Staff Salaries for this month
  const allSalaries = await getSalaryPayments();
  const lowerMonth = monthName.toLowerCase();
  const monthlySalaries = allSalaries.filter((sal) => {
    // Match monthLabel or month + year
    if (sal.monthLabel && sal.monthLabel.trim().toLowerCase() === monthLabel.trim().toLowerCase()) {
      return true;
    }
    const salMonth = (sal.month || '').trim().toLowerCase();
    const salYear = Number(sal.year);
    if (salMonth === lowerMonth && salYear === year) return true;
    // Fallback: paidAt date
    if (sal.paidAt) {
      const d = new Date(sal.paidAt);
      if (d.getFullYear() === year && d.getMonth() === getMonthIndex(monthName)) return true;
    }
    return false;
  });

  const salariesTotal = monthlySalaries.reduce((sum, sal) => sum + (Number(sal.netSalary) || 0), 0);

  // 4. Combined Total Expenses
  const totalExpenses = salariesTotal + generalExpensesTotal;

  // 5. Net Remaining Amount (Surplus / Deficit)
  const netRemaining = totalIncome - totalExpenses;
  const isSurplus = netRemaining > 0;

  // 6. Entitled Shares (55% and 45%)
  const share55Entitled = isSurplus ? Math.round(netRemaining * 0.55) : 0;
  const share45Entitled = isSurplus ? Math.round(netRemaining * 0.45) : 0;

  // 7. Fetch Payouts (Received amounts logged)
  const payouts = await getLedgerPayouts(monthLabel);
  const share55Received = payouts
    .filter((p) => p.partner === 'partner_55')
    .reduce((sum, p) => sum + p.amount, 0);
  const share45Received = payouts
    .filter((p) => p.partner === 'partner_45')
    .reduce((sum, p) => sum + p.amount, 0);

  const share55Remaining = share55Entitled - share55Received;
  const share45Remaining = share45Entitled - share45Received;

  return {
    monthLabel,
    monthName,
    year,
    totalIncome,
    invoicesCount: invoices.length,
    invoices,
    salariesTotal,
    salariesCount: monthlySalaries.length,
    salaries: monthlySalaries,
    generalExpensesTotal,
    expensesCount: expenses.length,
    expenses,
    totalExpenses,
    netRemaining,
    isSurplus,
    share55Entitled,
    share55Received,
    share55Remaining,
    share45Entitled,
    share45Received,
    share45Remaining,
    payouts,
  };
}

function getMonthIndex(name: string): number {
  const MONTHS = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
  ];
  return MONTHS.indexOf(name.toLowerCase());
}
