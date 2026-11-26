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

    // Derive clean username (e.g. "drace369" from drace369@gmail.com, or "admin", or displayName)
    let username = '';
    if (email && email.includes('@')) {
      username = email.split('@')[0];
    } else if (explicitUserName && !['System', 'Staff User', 'Authorized User'].includes(explicitUserName)) {
      username = explicitUserName;
    } else if (currentUser?.displayName) {
      username = currentUser.displayName;
    } else if (userId && userId !== 'system') {
      username = userId;
    } else {
      username = 'admin';
    }

    // Display name
    let userName = explicitUserName || currentUser?.displayName || username;

    const logId = 'act-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

    const logData = {
      id: logId,
      userId,
      userName,
      username,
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
 * Fetch all activity logs sorted by most recent first, with resolved usernames.
 */
export async function getActivityLogs(maxResults = 300): Promise<ActivityLog[]> {
  const coll = collection(db, 'activityLogs');
  let snapshot;

  // Pre-load user map to resolve usernames for older records
  const userMap = new Map<string, { email: string; displayName: string; username: string }>();
  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    usersSnap.forEach((uDoc) => {
      const uData = uDoc.data();
      const uEmail = (uData.email || '').trim().toLowerCase();
      const uName = uData.displayName || '';
      const uUname = uEmail ? uEmail.split('@')[0] : uName;
      userMap.set(uDoc.id, { email: uEmail, displayName: uName, username: uUname });
      if (uEmail) {
        userMap.set(uEmail, { email: uEmail, displayName: uName, username: uUname });
      }
    });
  } catch {
    // Non-critical fallback
  }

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
    const rawUserId = data.userId || 'system';
    const rawEmail = (data.userEmail || '').trim().toLowerCase();

    const matchedUser = userMap.get(rawUserId) || (rawEmail ? userMap.get(rawEmail) : undefined);

    let resolvedUsername = data.username;
    if (!resolvedUsername || resolvedUsername === 'System' || resolvedUsername === 'Staff User' || resolvedUsername === 'Authorized User') {
      if (rawEmail) {
        resolvedUsername = rawEmail.split('@')[0];
      } else if (matchedUser?.username) {
        resolvedUsername = matchedUser.username;
      } else if (data.userName && !['System', 'Staff User', 'Authorized User'].includes(data.userName)) {
        resolvedUsername = data.userName;
      } else if (rawUserId !== 'system') {
        resolvedUsername = rawUserId;
      } else {
        resolvedUsername = 'admin';
      }
    }

    const resolvedEmail = data.userEmail || matchedUser?.email || '';
    const resolvedName = data.userName || matchedUser?.displayName || resolvedUsername;

    logs.push({
      id: data.id || d.id,
      userId: rawUserId,
      userName: resolvedName,
      username: resolvedUsername,
      userEmail: resolvedEmail,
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
