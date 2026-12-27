'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Download,
  GraduationCap,
  Megaphone,
  Printer,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/common/Button';
import { ErrorState, LoadingSkeleton } from '@/components/common/FeedbackStates';
import { adminService } from '@/services/adminService';
import type {
  Announcement,
  Course,
  Department,
  FacultyMember,
  Student,
  TimetableSession,
} from '@/types';

const DEPT_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#64748b'];
const TODAY_DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
  new Date().getDay()
];

interface SemesterReportData {
  threshold: number;
  offerings: Array<{
    offeringId: string;
    term: string;
    section: string;
    courseCode: string;
    courseTitle: string;
    enrolledCount: number;
    sessionCount: number;
    attendanceRate: number | null;
    publishedGradesCount: number;
    avgMarksPercent: number | null;
  }>;
  attendanceAlerts: Array<{
    offeringId: string;
    courseCode: string;
    courseTitle: string;
    studentId: string;
    studentName: string;
    studentNumber: string;
    percentage: number;
    threshold: number;
  }>;
}

export default function AdminDashboardPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [faculty, setFaculty] = useState<FacultyMember[]>([]);
  const [timetable, setTimetable] = useState<TimetableSession[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [report, setReport] = useState<SemesterReportData>({
    threshold: 75,
    offerings: [],
    attendanceAlerts: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const [depts, crs, stus, facs, tt, anns, rep] = await Promise.all([
        adminService.getDepartments(),
        adminService.getCourses(),
        adminService.getStudents(),
        adminService.getFaculty(),
        adminService.getTimetable(),
        adminService.getAnnouncements(),
        adminService.getSemesterReport(75).catch(() => ({
          threshold: 75,
          offerings: [],
          attendanceAlerts: [],
        })),
      ]);
      setDepartments(depts);
      setCourses(crs);
      setStudents(stus);
      setFaculty(facs);
      setTimetable(tt);
      setAnnouncements(anns);
      setReport(rep);
    } catch {
      setError('Failed to load live dashboard data from the server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const exportCsv = () => {
    const headers = [
      'Course Code',
      'Course Title',
      'Term',
      'Section',
      'Enrolled Students',
      'Sessions Held',
      'Attendance %',
      'Published Grades',
      'Avg Marks %',
    ];
    const rows = report.offerings.map((o) => [
      o.courseCode,
      `"${o.courseTitle.replace(/"/g, '""')}"`,
      o.term,
      o.section,
      o.enrolledCount,
      o.sessionCount,
      o.attendanceRate ?? 'N/A',
      o.publishedGradesCount,
      o.avgMarksPercent ?? 'N/A',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `semester-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const activeEnrollments = students.filter(
    (s) => s.enrollmentStatus === 'Active'
  ).length;
  const todaysClasses = timetable.filter((t) => t.day === TODAY_DAY).length;
  const validRates = report.offerings
    .map((o) => o.attendanceRate)
    .filter((v): v is number => v !== null);
  const avgAttendance =
    validRates.length > 0
      ? `${Math.round(validRates.reduce((a, b) => a + b, 0) / validRates.length)}%`
      : '—';

  const deptDistribution = departments.map((d) => ({
    name: d.code,
    students: d.studentCount || 0,
  }));

  const offeringAttendanceChart = report.offerings.map((o) => ({
    course: `${o.courseCode}-${o.section}`,
    attendance: o.attendanceRate ?? 0,
    marks: o.avgMarksPercent ?? 0,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Live institutional overview synced directly with MongoDB."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={loadDashboard}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={exportCsv}
              disabled={report.offerings.length === 0}
            >
              Export CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              Print / PDF
            </Button>
            <Link
              href="/admin/enrollment"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              + New Enrollment
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Students"
          value={students.length}
          subtitle={`${activeEnrollments} actively enrolled`}
          icon={<Users className="h-5 w-5" />}
          accentClass="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          title="Total Faculty"
          value={faculty.length}
          subtitle={`${faculty.filter((f) => f.status === 'Active').length} active accounts`}
          icon={<UserCheck className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          title="Departments"
          value={departments.length}
          subtitle={`${departments.filter((d) => d.status === 'Active').length} active`}
          icon={<Building2 className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600"
        />
        <StatCard
          title="Courses"
          value={courses.length}
          subtitle={`${report.offerings.length} offerings`}
          icon={<BookOpen className="h-5 w-5" />}
          accentClass="bg-amber-50 text-amber-600"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Active Enrollments"
          value={activeEnrollments}
          subtitle={`Of ${students.length} registered students`}
          icon={<GraduationCap className="h-5 w-5" />}
          accentClass="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          title={`Today's Classes (${TODAY_DAY})`}
          value={todaysClasses}
          subtitle={`${timetable.length} total scheduled sessions`}
          icon={<CalendarDays className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600"
        />
        <StatCard
          title="Average Attendance"
          value={avgAttendance}
          subtitle={`${report.attendanceAlerts.length} low-attendance alerts`}
          icon={<ClipboardCheck className="h-5 w-5" />}
          accentClass="bg-emerald-50 text-emerald-600"
        />
      </div>

      {report.attendanceAlerts.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            <span>
              Attendance Alerts ({report.attendanceAlerts.length} below{' '}
              {report.threshold}%)
            </span>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {report.attendanceAlerts.map((al) => (
              <div
                key={`${al.offeringId}-${al.studentId}`}
                className="flex items-center justify-between rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {al.studentName}
                  </p>
                  <p className="truncate text-slate-500">
                    {al.courseCode} • {al.studentNumber}
                  </p>
                </div>
                <StatusBadge label={`${al.percentage}%`} tone="danger" />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            Department Student Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Live student headcount per department
          </p>
          {deptDistribution.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No department data available yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deptDistribution}
                    dataKey="students"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={3}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {deptDistribution.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={DEPT_COLORS[index % DEPT_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            Course Attendance &amp; Performance (%)
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Live rates computed from recorded sessions and published grades
          </p>
          {offeringAttendanceChart.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No course offerings recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={offeringAttendanceChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="course" tick={{ fontSize: 12 }} stroke="#64748b" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#64748b" domain={[0, 100]} />
                  <Tooltip />
                  <Bar
                    dataKey="attendance"
                    name="Attendance %"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="marks"
                    name="Avg Marks %"
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Recent Announcements
            </h2>
          </div>
          <Link
            href="/admin/announcements"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Manage all
          </Link>
        </div>
        {announcements.length === 0 ? (
          <p className="text-sm text-slate-500">No announcements published yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {announcements.slice(0, 4).map((item) => (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900">
                    {item.title}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={item.status} />
                    <StatusBadge label={item.priority} />
                  </div>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                  {item.content}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {item.category} • {item.date}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
