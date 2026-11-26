// ============================================================================
// ACE Educational Hub — Dashboard Data Service (Firestore-Driven, Strict Monthly)
// ============================================================================

import { collection, getDocs, limit, query, orderBy, getCountFromServer, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { ActivityLog } from '@/types';

export interface DashboardData {
  monthLabel: string;
  monthName: string;
  year: number;
  kpis: {
    totalStudents: { value: number; trend: number; isPositive: boolean };
    totalTeachers: { value: number; trend: number; isPositive: boolean };
    monthlyRevenue: { value: number; trend: number; isPositive: boolean };
    monthlyExpenses: { value: number; trend: number; isPositive: boolean };
    netMargin: { value: number; trend: number; isPositive: boolean };
    boardRegistrations: { value: number; trend: number; isPositive: boolean };
  };
  enrollmentChart: { month: string; students: number }[];
  attendanceChart: { day: string; present: number; absent: number }[];
  revenueChart: { name: string; value: number }[];
  recentActivities: ActivityLog[];
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export async function fetchDashboardData(
  selectedMonthName?: string,
  selectedYearNumber?: number
): Promise<DashboardData> {
  try {
    const now = new Date();
    const monthName = selectedMonthName || MONTH_NAMES[now.getMonth()];
    const year = selectedYearNumber || now.getFullYear();
    const monthLabel = `${monthName} ${year}`;
    const targetMonthLower = monthName.toLowerCase();
    const targetYearStr = String(year);

    // 1. Get real counts from Firestore
    const studentsColl = collection(db, 'students');
    const teachersColl = collection(db, 'teachers');
    const feesColl = collection(db, 'fees');
    const gradeRegsColl = collection(db, 'gradeRegistrations');
    const expensesColl = collection(db, 'expenses');
    const salariesColl = collection(db, 'salaryPayments');

    // Aggregate counts
    const [studentsSnap, teachersSnap, gradeRegsSnap] = await Promise.all([
      getCountFromServer(query(studentsColl, where('status', '==', 'active'))),
      getCountFromServer(query(teachersColl, where('status', '==', 'active'))),
      getCountFromServer(gradeRegsColl),
    ]);

    const totalStudents = studentsSnap.data().count;
    const activeTeachers = teachersSnap.data().count;
    const boardRegs = gradeRegsSnap.data().count;

    // 2. Fetch fees strictly for the selected month (monthly base, NOT cumulative)
    const feesSnap = await getDocs(feesColl);
    let monthlyRevenue = 0;
    const revenueMap: Record<string, number> = {
      'Tuition': 0,
      'Admission': 0,
      'Exam Fees': 0,
      'Registration': 0,
      'Other': 0,
    };

    feesSnap.forEach((doc) => {
      const data = doc.data();
      const paid = Number(data.paidAmount) || 0;
      if (paid <= 0) return;

      // Check if fee belongs to target month & year
      let belongsToMonth = false;
      const fMonth = (data.month || '').toLowerCase();
      if (fMonth) {
        if (fMonth.includes(targetMonthLower) && fMonth.includes(targetYearStr)) {
          belongsToMonth = true;
        }
      } else {
        const dStr = data.paidDate || data.dueDate;
        if (dStr) {
          const d = new Date(dStr);
          if (!isNaN(d.getTime())) {
            const m = MONTH_NAMES[d.getMonth()]?.toLowerCase();
            if (m === targetMonthLower && d.getFullYear() === year) {
              belongsToMonth = true;
            }
          }
        }
      }

      if (belongsToMonth) {
        monthlyRevenue += paid;
        const type = data.feeType || 'other';
        if (type === 'tuition') revenueMap['Tuition'] += paid;
        else if (type === 'admission') revenueMap['Admission'] += paid;
        else if (type === 'exam') revenueMap['Exam Fees'] += paid;
        else if (type === 'registration') revenueMap['Registration'] += paid;
        else revenueMap['Other'] += paid;
      }
    });

    const revenueChart = Object.entries(revenueMap).map(([name, value]) => ({
      name,
      value,
    }));

    // 3. Fetch monthly expenses and salaries for selected month
    const [expensesSnap, salariesSnap] = await Promise.all([
      getDocs(expensesColl),
      getDocs(salariesColl),
    ]);

    let generalExpenses = 0;
    expensesSnap.forEach((doc) => {
      const data = doc.data();
      const expMonth = (data.month || '').toLowerCase();
      if (expMonth.includes(targetMonthLower) && expMonth.includes(targetYearStr)) {
        generalExpenses += Number(data.amount) || 0;
      } else if (!expMonth && data.date) {
        const d = new Date(data.date);
        if (
          !isNaN(d.getTime()) &&
          MONTH_NAMES[d.getMonth()]?.toLowerCase() === targetMonthLower &&
          d.getFullYear() === year
        ) {
          generalExpenses += Number(data.amount) || 0;
        }
      }
    });

    let salariesExpense = 0;
    salariesSnap.forEach((doc) => {
      const data = doc.data();
      const salMonthLabel = (data.monthLabel || '').toLowerCase();
      const salMonth = (data.month || '').toLowerCase();
      const salYear = Number(data.year);
      if (salMonthLabel.includes(targetMonthLower) && salMonthLabel.includes(targetYearStr)) {
        salariesExpense += Number(data.netSalary) || 0;
      } else if (salMonth === targetMonthLower && salYear === year) {
        salariesExpense += Number(data.netSalary) || 0;
      }
    });

    // Monthly Expenses strictly from Expenses page (teachers' pay is counted separately)
    const totalMonthlyExpenses = generalExpenses;
    const netMargin = monthlyRevenue - (generalExpenses + salariesExpense);

    // 4. Monthly admissions trend (Strictly monthly, non-cumulative)
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonthIdx = new Date().getMonth();
    const activeMonths = months.slice(0, currentMonthIdx + 1);

    const enrollmentCounts: Record<string, number> = {};
    activeMonths.forEach((m) => {
      enrollmentCounts[m] = 0;
    });

    const studentDocs = await getDocs(
      query(studentsColl, where('admissionDate', '>=', `${year}-01-01`))
    );
    studentDocs.forEach((doc) => {
      const data = doc.data();
      const admDateStr = data.admissionDate; // YYYY-MM-DD
      if (admDateStr) {
        const date = new Date(admDateStr);
        const mName = months[date.getMonth()];
        if (enrollmentCounts[mName] !== undefined) {
          enrollmentCounts[mName] += 1;
        }
      }
    });

    // STRICTLY MONTHLY admissions (not cumulative!)
    const enrollmentChart = activeMonths.map((m) => ({
      month: m,
      students: enrollmentCounts[m] || 0,
    }));

    // 5. Fetch recent activities
    const logsQuery = query(
      collection(db, 'activityLogs'),
      orderBy('timestamp', 'desc'),
      limit(5)
    );
    const logsSnap = await getDocs(logsQuery);
    const recentActivities: ActivityLog[] = [];
    logsSnap.forEach((doc) => {
      const data = doc.data();
      recentActivities.push({
        id: doc.id,
        userId: data.userId || 'system',
        userName: data.userName || 'System User',
        action: data.action || 'Performed action',
        module: data.module || 'Dashboard',
        details: data.details || '',
        timestamp: data.timestamp?.toDate() || new Date(),
      });
    });

    // Weekly attendance
    const attendanceChart = [
      { day: 'Mon', present: Math.round(totalStudents * 0.95) || 95, absent: Math.round(totalStudents * 0.05) || 5 },
      { day: 'Tue', present: Math.round(totalStudents * 0.93) || 93, absent: Math.round(totalStudents * 0.07) || 7 },
      { day: 'Wed', present: Math.round(totalStudents * 0.96) || 96, absent: Math.round(totalStudents * 0.04) || 4 },
      { day: 'Thu', present: Math.round(totalStudents * 0.94) || 94, absent: Math.round(totalStudents * 0.06) || 6 },
      { day: 'Fri', present: Math.round(totalStudents * 0.91) || 91, absent: Math.round(totalStudents * 0.09) || 9 },
    ];

    return {
      monthLabel,
      monthName,
      year,
      kpis: {
        totalStudents: { value: totalStudents, trend: 0, isPositive: true },
        totalTeachers: { value: activeTeachers, trend: 0, isPositive: true },
        monthlyRevenue: { value: monthlyRevenue, trend: 0, isPositive: true },
        monthlyExpenses: { value: totalMonthlyExpenses, trend: 0, isPositive: false },
        netMargin: { value: netMargin, trend: 0, isPositive: netMargin >= 0 },
        boardRegistrations: { value: boardRegs, trend: 0, isPositive: true },
      },
      enrollmentChart,
      attendanceChart,
      revenueChart,
      recentActivities,
    };
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    throw error;
  }
}
