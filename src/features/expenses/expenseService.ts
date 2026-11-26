// ============================================================================
// ACE Educational Hub — Expense Service (Firestore)
// Fixed: removed orderBy to avoid missing index error on empty collection
// ============================================================================

import {
  collection, doc, getDocs, setDoc, updateDoc, deleteDoc,
  serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Expense } from '@/types';
import { logActivity } from '@/features/activity/activityService';

// ── Helpers ───────────────────────────────────────────────────────────────────

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (val && typeof (val as Timestamp).toDate === 'function') return (val as Timestamp).toDate();
  return new Date(val as string);
}

function getMonthLabel(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

export async function getExpenses(): Promise<Expense[]> {
  // Simple collection fetch — no orderBy to avoid missing Firestore index
  const snap = await getDocs(collection(db, 'expenses'));
  const items = snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
    createdAt: toDate(d.data().createdAt),
    updatedAt: toDate(d.data().updatedAt),
  })) as Expense[];
  // Sort client-side by date descending
  return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export async function getExpensesByMonth(monthLabel: string): Promise<Expense[]> {
  const all = await getExpenses();
  const lowerLabel = monthLabel.toLowerCase().trim();
  const parts = lowerLabel.split(/\s+/);
  const targetMonth = parts[0] || '';
  const targetYear = parts[1] || '';

  const MONTHS = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december'
  ];

  return all.filter((exp) => {
    // 1. Direct match on month field
    const expMonth = (exp.month || '').toLowerCase().trim();
    if (expMonth) {
      if (expMonth === lowerLabel) return true;
      if (targetMonth && targetYear && expMonth.includes(targetMonth) && expMonth.includes(targetYear)) return true;
      if (targetMonth && !targetYear && expMonth.includes(targetMonth)) return true;
    }

    // 2. Fallback to date (YYYY-MM-DD)
    if (exp.date) {
      const d = new Date(exp.date);
      if (!isNaN(d.getTime())) {
        const mIdx = d.getMonth();
        const mName = MONTHS[mIdx];
        const yr = String(d.getFullYear());
        if (targetMonth && targetYear && mName === targetMonth && yr === targetYear) return true;
        if (targetMonth && !targetYear && mName === targetMonth) return true;
      }
    }

    return false;
  });
}

export async function addExpense(
  data: Omit<Expense, 'id' | 'month' | 'createdAt' | 'updatedAt'>,
  creatorId: string,
): Promise<Expense> {
  const newId = 'exp-' + Math.random().toString(36).substring(2, 9);
  const now = new Date();
  const expense: Expense = {
    ...data,
    id: newId,
    month: getMonthLabel(data.date),
    createdAt: now,
    updatedAt: now,
    createdBy: creatorId,
  };

  await setDoc(doc(db, 'expenses', newId), {
    ...expense,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await logActivity(
    'Added Expense',
    'Expenses',
    `Added ${expense.category} expense: "${expense.description}" for Rs ${expense.amount.toLocaleString()} (Date: ${expense.date})`,
    { entityId: newId, entityType: 'expense', userId: creatorId }
  );

  return expense;
}

export async function updateExpense(
  id: string,
  data: Partial<Expense>,
): Promise<void> {
  await updateDoc(doc(db, 'expenses', id), {
    ...data,
    ...(data.date ? { month: getMonthLabel(data.date) } : {}),
    updatedAt: serverTimestamp(),
  });

  await logActivity(
    'Updated Expense',
    'Expenses',
    `Updated expense: "${data.description || id}" (Rs ${data.amount || ''})`,
    { entityId: id, entityType: 'expense' }
  );
}

export async function deleteExpense(id: string): Promise<void> {
  await deleteDoc(doc(db, 'expenses', id));

  await logActivity(
    'Deleted Expense',
    'Expenses',
    `Deleted expense record ID: ${id}`,
    { entityId: id, entityType: 'expense' }
  );
}

// ── Summary helpers ───────────────────────────────────────────────────────────

export interface ExpenseSummary {
  totalThisMonth: number;
  totalThisYear: number;
  totalLifetime: number;
  byCategory: { category: string; total: number }[];
}

export async function getExpenseSummary(targetMonthLabel?: string): Promise<ExpenseSummary> {
  const all = await getExpenses();
  const now = new Date();
  const selectedLabel = (targetMonthLabel || getMonthLabel()).toLowerCase().trim();
  const parts = selectedLabel.split(/\s+/);
  const targetMonth = parts[0] || '';
  const targetYear = parts[1] || String(now.getFullYear());

  const MONTHS = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december'
  ];

  const monthExpenses = all.filter((e) => {
    const eMonth = (e.month || '').toLowerCase().trim();
    if (eMonth) {
      if (eMonth === selectedLabel) return true;
      if (targetMonth && targetYear && eMonth.includes(targetMonth) && eMonth.includes(targetYear)) return true;
      if (targetMonth && !targetYear && eMonth.includes(targetMonth)) return true;
    }
    if (e.date) {
      const d = new Date(e.date);
      if (!isNaN(d.getTime())) {
        const mIdx = d.getMonth();
        const mName = MONTHS[mIdx];
        const yr = String(d.getFullYear());
        if (targetMonth && targetYear && mName === targetMonth && yr === targetYear) return true;
        if (targetMonth && !targetYear && mName === targetMonth) return true;
      }
    }
    return false;
  });

  const totalThisMonth = monthExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const totalLifetime = all.reduce((s, e) => s + (e.amount || 0), 0);

  const totalThisYear = all
    .filter((e) => {
      try { return new Date(e.date).getFullYear() === now.getFullYear(); } catch { return false; }
    })
    .reduce((s, e) => s + (e.amount || 0), 0);

  // Group by category for selected month
  const catMap: Record<string, number> = {};
  monthExpenses.forEach((e) => {
    catMap[e.category] = (catMap[e.category] || 0) + (e.amount || 0);
  });
  const byCategory = Object.entries(catMap)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  return { totalThisMonth, totalThisYear, totalLifetime, byCategory };
}
