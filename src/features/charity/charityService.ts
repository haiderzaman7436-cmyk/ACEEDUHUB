// ============================================================================
// ACE Educational Hub — Charity & Scholarship Service (Firestore)
// Completely independent of student billing, fees, and invoices.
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
import { logActivity } from '@/features/activity/activityService';

export interface CharityRecord {
  id: string;
  studentName: string;
  guardianName?: string;
  className: string;
  phone?: string;
  amount: number;
  date: string; // YYYY-MM-DD
  month: string; // e.g. "November 2026"
  reason?: string;
  category?: 'fee_support' | 'orphan_fund' | 'books_uniform' | 'full_scholarship' | 'other';
  status: 'active' | 'completed' | 'paused';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string;
  createdByName?: string;
}

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (val && typeof (val as Timestamp).toDate === 'function') return (val as Timestamp).toDate();
  return new Date(val as string);
}

export function getMonthLabel(dateStr?: string): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export async function getCharityRecords(): Promise<CharityRecord[]> {
  const snap = await getDocs(collection(db, 'charityRecords'));
  const records = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      amount: Number(data.amount) || 0,
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    } as CharityRecord;
  });

  return records.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export async function getCharityRecordsByMonth(monthLabel: string): Promise<CharityRecord[]> {
  const all = await getCharityRecords();
  const lower = monthLabel.trim().toLowerCase();
  return all.filter((r) => (r.month || '').trim().toLowerCase() === lower);
}

export async function addCharityRecord(
  data: Omit<CharityRecord, 'id' | 'createdAt' | 'updatedAt' | 'month'> & { month?: string },
  userId: string,
  userName: string,
): Promise<CharityRecord> {
  const newId = 'chr-' + Math.random().toString(36).substring(2, 9);
  const now = new Date();
  const month = data.month || getMonthLabel(data.date);

  const record: CharityRecord = {
    ...data,
    id: newId,
    month,
    createdAt: now,
    updatedAt: now,
    createdBy: userId,
    createdByName: userName,
  };

  await setDoc(doc(db, 'charityRecords', newId), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await logActivity(
    'Added Student Charity Record',
    'Charity',
    `Recorded Rs ${record.amount.toLocaleString()} scholarship/charity for student ${record.studentName} (${record.className}, ${record.category || 'Support'}) by ${userName}`,
    { entityId: newId, entityType: 'charityRecord', userId, userName }
  );

  return record;
}

export async function updateCharityRecord(
  id: string,
  updates: Partial<Omit<CharityRecord, 'id' | 'createdAt' | 'updatedAt'>>,
): Promise<void> {
  const data: Record<string, any> = {
    ...updates,
    updatedAt: serverTimestamp(),
  };

  if (updates.date && !updates.month) {
    data.month = getMonthLabel(updates.date);
  }

  await updateDoc(doc(db, 'charityRecords', id), data);

  await logActivity(
    'Updated Student Charity Record',
    'Charity',
    `Updated charity record for student ${updates.studentName || id}`,
    { entityId: id, entityType: 'charityRecord' }
  );
}

export async function deleteCharityRecord(id: string): Promise<void> {
  await deleteDoc(doc(db, 'charityRecords', id));

  await logActivity(
    'Deleted Student Charity Record',
    'Charity',
    `Deleted student charity record ID ${id}`,
    { entityId: id, entityType: 'charityRecord' }
  );
}
