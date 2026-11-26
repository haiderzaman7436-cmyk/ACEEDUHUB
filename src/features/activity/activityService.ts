// ============================================================================
// ACE Educational Hub — Activity & Audit Logging Service
// Tracks user activities, CRUD operations, payments, and system events
// ============================================================================

import {
  collection,
  doc,
  getDocs,
  setDoc,
  serverTimestamp,
  Timestamp,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import type { ActivityLog } from '@/types';

export interface LogActivityParams {
  action: string;
  module: string;
  details: string;
  entityId?: string;
  entityType?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
}

/**
 * Record a user action in the centralized activityLogs Firestore collection.
 * Automatically captures the currently signed-in user's email, name, and timestamp.
 */
export async function logActivity(
  actionOrParams: string | LogActivityParams,
  module?: string,
  details?: string,
  extra?: {
    entityId?: string;
    entityType?: string;
    userId?: string;
    userName?: string;
    userEmail?: string;
    userRole?: string;
  }
): Promise<void> {
  try {
    let action = '';
    let mod = 'General';
    let det = '';
    let entityId = extra?.entityId;
    let entityType = extra?.entityType;
    let explicitUserId = extra?.userId;
    let explicitUserName = extra?.userName;
    let explicitUserEmail = extra?.userEmail;
    let explicitUserRole = extra?.userRole;

    if (typeof actionOrParams === 'object') {
      action = actionOrParams.action;
      mod = actionOrParams.module;
      det = actionOrParams.details;
      entityId = actionOrParams.entityId;
      entityType = actionOrParams.entityType;
      explicitUserId = actionOrParams.userId;
      explicitUserName = actionOrParams.userName;
      explicitUserEmail = actionOrParams.userEmail;
      explicitUserRole = actionOrParams.userRole;
    } else {
      action = actionOrParams;
      mod = module || 'General';
      det = details || '';
    }

    const currentUser = auth.currentUser;
    const email = explicitUserEmail || currentUser?.email || '';
    const userId = explicitUserId || currentUser?.uid || 'system';

    // Derive readable user name
    let userName = explicitUserName || currentUser?.displayName;
    if (!userName && email) {
      const prefix = email.split('@')[0];
      userName = prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }
    if (!userName) userName = 'Staff User';

    const logId = 'act-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

    const logData = {
      id: logId,
      userId,
      userName,
      userEmail: email,
      userRole: explicitUserRole || (email.includes('admin') ? 'admin' : email ? 'manager' : 'staff'),
      action,
      module: mod,
      details: det,
      entityId: entityId || '',
      entityType: entityType || '',
      timestamp: serverTimestamp(),
    };

    await setDoc(doc(db, 'activityLogs', logId), logData);
  } catch (err) {
    // Non-blocking background log
    console.warn('Failed to record activity log:', err);
  }
}

/**
 * Fetch all activity logs sorted by most recent first.
 */
export async function getActivityLogs(maxResults = 300): Promise<ActivityLog[]> {
  const coll = collection(db, 'activityLogs');
  let snapshot;

  try {
    const q = query(coll, orderBy('timestamp', 'desc'), limit(maxResults));
    snapshot = await getDocs(q);
  } catch {
    // Fallback if index isn't created: fetch without orderBy and sort in memory
    snapshot = await getDocs(coll);
  }

  const logs: ActivityLog[] = [];
  snapshot.forEach((d) => {
    const data = d.data();
    logs.push({
      id: data.id || d.id,
      userId: data.userId || 'system',
      userName: data.userName || 'Staff User',
      userEmail: data.userEmail || '',
      userRole: data.userRole || '',
      action: data.action || 'Unknown Action',
      module: data.module || 'System',
      details: data.details || '',
      entityId: data.entityId,
      entityType: data.entityType,
      timestamp: toDate(data.timestamp),
    });
  });

  // Client-side sort descending by timestamp
  logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  return logs.slice(0, maxResults);
}

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate();
  }
  const d = new Date(val as string);
  return isNaN(d.getTime()) ? new Date() : d;
}
