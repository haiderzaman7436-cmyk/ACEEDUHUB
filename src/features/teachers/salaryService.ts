// ============================================================================
// ACE Educational Hub — Salary Service (Firestore)
// ============================================================================

import { collection, doc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { SalaryPayment } from '@/types';

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (val && typeof (val as Timestamp).toDate === 'function') return (val as Timestamp).toDate();
  const d = new Date(val as string);
  return isNaN(d.getTime()) ? new Date() : d;
}

export async function getSalaryPayments(): Promise<SalaryPayment[]> {
  const snap = await getDocs(collection(db, 'salaryPayments'));
  const items = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      paidAt: toDate(data.paidAt),
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  }) as SalaryPayment[];
  return items.sort((a, b) => (b.createdAt?.getTime?.() || 0) - (a.createdAt?.getTime?.() || 0));
}

export async function getSalaryPaymentsByTeacher(teacherId: string): Promise<SalaryPayment[]> {
  const all = await getSalaryPayments();
  return all.filter((p) => p.teacherId === teacherId);
}

export async function recordSalaryPayment(
  paymentData: Omit<SalaryPayment, 'id' | 'createdAt' | 'updatedAt' | 'receiptNumber' | 'paidAt' | 'paidBy' | 'paidByName'>,
  paidByUserId: string,
  paidByUserName: string,
): Promise<SalaryPayment> {
  const now = new Date();
  const paymentId = 'pay-' + Math.random().toString(36).substring(2, 9);

  // Custom salary receipt number
  const receiptNo = 'SAL-' + now.getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);

  const newPayment: SalaryPayment = {
    ...paymentData,
    id: paymentId,
    receiptNumber: receiptNo,
    paidBy: paidByUserId,
    paidByName: paidByUserName,
    paidAt: now,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, 'salaryPayments', paymentId), {
    ...newPayment,
    paidAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Log activity
  await logActivity(
    paidByUserId,
    'Paid Staff Salary',
    `Salary of ${formatCurrency(newPayment.netSalary)} paid to ${newPayment.teacherName} for ${newPayment.monthLabel}`,
  );

  return newPayment;
}

export async function updateSalaryPayment(
  paymentId: string,
  updates: Partial<Pick<SalaryPayment, 'month' | 'year' | 'monthLabel' | 'basicSalary' | 'deductions' | 'bonus' | 'netSalary' | 'paymentMethod' | 'notes'>>,
  userId: string,
): Promise<void> {
  await updateDoc(doc(db, 'salaryPayments', paymentId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });

  await logActivity(
    userId,
    'Updated Staff Salary Payment',
    `Salary payment ${paymentId} updated${updates.netSalary !== undefined ? ` (Net: ${formatCurrency(updates.netSalary)})` : ''}.`,
  );
}

export async function deleteSalaryPayment(paymentId: string, userId: string): Promise<void> {
  await deleteDoc(doc(db, 'salaryPayments', paymentId));
  await logActivity(userId, 'Deleted Staff Salary Payment', `Salary payment ${paymentId} was deleted.`);
}

// ── Activity Log Helper ──────────────────────────────────────────────────────

async function logActivity(userId: string, action: string, details: string) {
  const logId = 'log-' + Math.random().toString(36).substring(2, 9);
  const log = {
    id: logId,
    userId,
    userName: 'Authorized User',
    action,
    module: 'Finance',
    details,
    timestamp: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'activityLogs', logId), log);
  } catch {
    // non-critical
  }
}

function formatCurrency(amount: number) {
  return 'PKR ' + amount.toLocaleString('en-PK');
}
