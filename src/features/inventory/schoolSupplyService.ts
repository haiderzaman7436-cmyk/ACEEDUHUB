// ============================================================================
// ACE Educational Hub — School Supplies & General Stock Service (Firestore)
// ============================================================================

import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
  serverTimestamp,
  query,
  orderBy,
  limit,
  where,
} from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { logActivity } from '@/features/activity/activityService';
import type { SchoolSupplyItem, SchoolSupplyLog } from '@/types';

const SUPPLIES_COL = 'schoolSupplies';
const LOGS_COL = 'schoolSupplyLogs';

function resolveUsername(explicitName?: string): string {
  const currentUser = auth.currentUser;
  const email = currentUser?.email || '';
  if (email && email.includes('@')) return email.split('@')[0];
  if (explicitName) return explicitName;
  if (currentUser?.displayName) return currentUser.displayName;
  return 'admin';
}

export async function getSchoolSupplies(): Promise<SchoolSupplyItem[]> {
  const snap = await getDocs(collection(db, SUPPLIES_COL));
  const list = snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: data.name || '',
      category: data.category || 'General',
      unit: data.unit || 'pcs',
      availableQuantity: Number(data.availableQuantity ?? 0),
      notes: data.notes || '',
      createdAt: data.createdAt?.toDate?.() || new Date(),
      updatedAt: data.updatedAt?.toDate?.() || new Date(),
    } as SchoolSupplyItem;
  });
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export async function addSchoolSupply(
  data: {
    name: string;
    category?: string;
    unit?: string;
    availableQuantity: number;
    notes?: string;
  },
  performedBy?: string,
): Promise<SchoolSupplyItem> {
  const newId = 'sup-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
  const now = new Date();
  const qty = Math.max(0, Number(data.availableQuantity) || 0);
  const item: SchoolSupplyItem = {
    id: newId,
    name: data.name.trim(),
    category: data.category?.trim() || 'General',
    unit: data.unit?.trim() || 'pcs',
    availableQuantity: qty,
    notes: data.notes?.trim() || '',
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, SUPPLIES_COL, newId), {
    ...item,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const actor = resolveUsername(performedBy);

  if (qty > 0) {
    const logId = 'suplog-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    await setDoc(doc(db, LOGS_COL, logId), {
      id: logId,
      itemId: newId,
      itemName: item.name,
      type: 'add',
      quantity: qty,
      previousQuantity: 0,
      newQuantity: qty,
      reason: 'Initial stock added',
      performedBy: actor,
      createdAt: serverTimestamp(),
    });
  }

  await logActivity({
    action: 'Added School Supply Item',
    module: 'School Supplies',
    details: `Added "${item.name}" with initial quantity ${qty} ${item.unit || 'pcs'}`,
    entityId: newId,
    entityType: 'schoolSupply',
    userName: actor,
  });

  return item;
}

export async function updateSchoolSupply(
  id: string,
  data: {
    name: string;
    category?: string;
    unit?: string;
    notes?: string;
  },
  performedBy?: string,
): Promise<void> {
  await updateDoc(doc(db, SUPPLIES_COL, id), {
    name: data.name.trim(),
    category: data.category?.trim() || 'General',
    unit: data.unit?.trim() || 'pcs',
    notes: data.notes?.trim() || '',
    updatedAt: serverTimestamp(),
  });

  await logActivity({
    action: 'Updated School Supply Item',
    module: 'School Supplies',
    details: `Updated details for "${data.name.trim()}"`,
    entityId: id,
    entityType: 'schoolSupply',
    userName: resolveUsername(performedBy),
  });
}

export async function deleteSchoolSupply(
  id: string,
  itemName: string,
  performedBy?: string,
): Promise<void> {
  await deleteDoc(doc(db, SUPPLIES_COL, id));

  await logActivity({
    action: 'Deleted School Supply Item',
    module: 'School Supplies',
    details: `Deleted item "${itemName}"`,
    entityId: id,
    entityType: 'schoolSupply',
    userName: resolveUsername(performedBy),
  });
}

export async function adjustSchoolSupplyStock(params: {
  itemId: string;
  type: 'add' | 'deduct';
  quantity: number;
  reason: string;
  performedBy?: string;
}): Promise<{ previousQuantity: number; newQuantity: number }> {
  const { itemId, type, quantity, reason, performedBy } = params;
  const qty = Number(quantity);

  if (!Number.isFinite(qty) || qty <= 0) {
    throw new Error('Quantity must be greater than zero.');
  }

  const cleanReason = reason.trim();
  if (type === 'deduct' && !cleanReason) {
    throw new Error('Reason is required when deducting stock.');
  }

  const actor = resolveUsername(performedBy);
  const itemRef = doc(db, SUPPLIES_COL, itemId);

  const result = await runTransaction(db, async (tx) => {
    const snap = await tx.get(itemRef);
    if (!snap.exists()) {
      throw new Error('Item not found.');
    }

    const data = snap.data();
    const currentQty = Number(data.availableQuantity ?? 0);
    const itemName = String(data.name || 'Item');
    const unit = String(data.unit || 'pcs');

    if (type === 'deduct' && qty > currentQty) {
      throw new Error(`Cannot deduct ${qty} ${unit}. Only ${currentQty} ${unit} available.`);
    }

    const newQty = type === 'add' ? currentQty + qty : currentQty - qty;

    tx.update(itemRef, {
      availableQuantity: newQty,
      updatedAt: serverTimestamp(),
    });

    const logId = 'suplog-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    const logRef = doc(db, LOGS_COL, logId);
    tx.set(logRef, {
      id: logId,
      itemId,
      itemName,
      type,
      quantity: qty,
      previousQuantity: currentQty,
      newQuantity: newQty,
      reason: cleanReason || (type === 'add' ? 'Stock added' : ''),
      performedBy: actor,
      createdAt: serverTimestamp(),
    });

    return { previousQuantity: currentQty, newQuantity: newQty, itemName, unit };
  });

  await logActivity({
    action: type === 'add' ? 'Added School Supply Stock' : 'Deducted School Supply Stock',
    module: 'School Supplies',
    details: `${type === 'add' ? '+' : '-'}${qty} ${result.unit} for "${result.itemName}" (${result.previousQuantity} -> ${result.newQuantity})${cleanReason ? ` | Reason: ${cleanReason}` : ''}`,
    entityId: itemId,
    entityType: 'schoolSupply',
    userName: actor,
  });

  return {
    previousQuantity: result.previousQuantity,
    newQuantity: result.newQuantity,
  };
}

export async function getSchoolSupplyLogs(itemId?: string, maxResults = 300): Promise<SchoolSupplyLog[]> {
  const colRef = collection(db, LOGS_COL);
  let snap;

  try {
    if (itemId) {
      const q = query(colRef, where('itemId', '==', itemId), orderBy('createdAt', 'desc'), limit(maxResults));
      snap = await getDocs(q);
    } else {
      const q = query(colRef, orderBy('createdAt', 'desc'), limit(maxResults));
      snap = await getDocs(q);
    }
  } catch {
    // Fallback if composite index is not created yet
    const allSnap = await getDocs(colRef);
    const mapped = allSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        itemId: data.itemId || '',
        itemName: data.itemName || '',
        type: data.type === 'deduct' ? 'deduct' : 'add',
        quantity: Number(data.quantity ?? 0),
        previousQuantity: Number(data.previousQuantity ?? 0),
        newQuantity: Number(data.newQuantity ?? 0),
        reason: data.reason || '',
        performedBy: data.performedBy || 'admin',
        createdAt: data.createdAt?.toDate?.() || new Date(0),
      } as SchoolSupplyLog;
    });
    const filtered = itemId ? mapped.filter((l) => l.itemId === itemId) : mapped;
    return filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, maxResults);
  }

  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      itemId: data.itemId || '',
      itemName: data.itemName || '',
      type: data.type === 'deduct' ? 'deduct' : 'add',
      quantity: Number(data.quantity ?? 0),
      previousQuantity: Number(data.previousQuantity ?? 0),
      newQuantity: Number(data.newQuantity ?? 0),
      reason: data.reason || '',
      performedBy: data.performedBy || 'admin',
      createdAt: data.createdAt?.toDate?.() || new Date(),
    } as SchoolSupplyLog;
  });
}
