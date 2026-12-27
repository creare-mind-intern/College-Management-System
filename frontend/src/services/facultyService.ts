import { apiClient, USE_MOCK_DATA } from '@/lib/api-client';
import { calculateGrade } from '@/lib/validation';
import {
  CURRENT_FACULTY_ID,
  MOCK_ANNOUNCEMENTS,
  MOCK_ATTENDANCE_RECORDS,
  MOCK_COURSES,
  MOCK_FACULTY,
  MOCK_GRADES,
  MOCK_STUDENTS,
  MOCK_TIMETABLE,
} from '@/data/mockData';
import type {
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  Course,
  DayOfWeek,
  FacultyMember,
  Student,
  StudentGrade,
  TimetableSession,
} from '@/types';

const delay = (ms = 200) => new Promise((res) => setTimeout(res, ms));

const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function toDayOfWeek(iso: string): DayOfWeek {
  const d = new Date(iso);
  const idx = d.getDay();
  if (idx === 0) return 'Monday';
  return DAYS_OF_WEEK[idx - 1] || 'Monday';
}

function toTimeHHMM(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

interface ListResponse<T> {
  data: T[];
  pagination?: { page: number; limit: number; total: number };
}

interface ItemResponse<T> {
  data: T;
}

interface BackendUser {
  _id: string;
  name: string;
  email: string;
  role: string;
  departmentId?: string;
  createdAt?: string;
}

interface BackendDepartment {
  _id: string;
  name: string;
  code: string;
}

interface BackendCourse {
  _id: string;
  code: string;
  title: string;
  departmentId: string;
}

interface BackendOffering {
  _id: string;
  courseId: string;
  facultyId: string;
  term: string;
  section: string;
}

interface BackendRosterEntry {
  _id: string;
  offeringId: string;
  studentId: string;
  createdAt?: string;
  student?: { _id: string; name: string; studentNumber?: string };
}

interface BackendSession {
  _id: string;
  offeringId: string;
  startsAt: string;
  endsAt: string;
  room: string;
  topic?: string;
}

interface BackendAttendanceRow {
  _id: string;
  sessionId: string;
  offeringId: string;
  studentId: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  updatedAt?: string;
}

interface BackendGradeRow {
  _id: string;
  offeringId: string;
  studentId: string;
  marks: number;
  maxMarks: number;
  letter?: string | null;
  feedback?: string | null;
  status: 'DRAFT' | 'PUBLISHED';
}

interface BackendAnnouncement {
  _id: string;
  title: string;
  message: string;
  audience: 'ALL' | 'STUDENT' | 'FACULTY';
  createdAt: string;
}

export const facultyService = {
  async getProfile(facultyId = CURRENT_FACULTY_ID): Promise<FacultyMember> {
    if (USE_MOCK_DATA) {
      await delay();
      return MOCK_FACULTY.find((f) => f.id === facultyId) || MOCK_FACULTY[0];
    }
    const [meRes, offersRes] = await Promise.all([
      apiClient.get<ItemResponse<BackendUser>>('/auth/me'),
      apiClient.get<ListResponse<BackendOffering>>('/offerings', {
        params: { limit: 100 },
      }),
    ]);
    const me = meRes.data.data;
    const dept = me.departmentId
      ? (
          await apiClient
            .get<ItemResponse<BackendDepartment>>(
              `/departments/${me.departmentId}`
            )
            .catch(() => null)
        )?.data.data
      : null;

    const assignedCourses: string[] = [];
    const assignedCourseIds: string[] = [];
    await Promise.all(
      offersRes.data.data.map(async (o) => {
        assignedCourseIds.push(o._id);
        const crs = await apiClient
          .get<ItemResponse<BackendCourse>>(`/courses/${o.courseId}`)
          .catch(() => null);
        if (crs?.data.data) {
          assignedCourses.push(
            `${crs.data.data.title} (${o.term} - ${o.section})`
          );
        }
      })
    );

    const ext = me as BackendUser & {
      phone?: string;
      officeRoom?: string;
      qualification?: string;
      avatarUrl?: string;
    };

    return {
      id: ext._id,
      name: ext.name,
      email: ext.email,
      phone: ext.phone || '—',
      designation: 'Faculty Member',
      departmentId: ext.departmentId || '',
      departmentName: dept?.name || 'Department',
      assignedCourseIds,
      assignedCourses,
      status: 'Active',
      joiningDate: ext.createdAt ? ext.createdAt.slice(0, 10) : '—',
      qualification: ext.qualification || 'Faculty',
      officeRoom: ext.officeRoom || 'Academic Block',
      avatarUrl: ext.avatarUrl,
    };
  },

  async updateProfile(
    payload: Pick<
      FacultyMember,
      'name' | 'phone' | 'officeRoom' | 'qualification' | 'avatarUrl'
    >,
    facultyId = CURRENT_FACULTY_ID
  ): Promise<FacultyMember> {
    if (USE_MOCK_DATA) {
      await delay();
      const base =
        MOCK_FACULTY.find((f) => f.id === facultyId) || MOCK_FACULTY[0];
      return { ...base, ...payload };
    }
    await apiClient.patch('/auth/me', {
      name: payload.name,
      phone: payload.phone,
      officeRoom: payload.officeRoom,
      qualification: payload.qualification,
      avatarUrl: payload.avatarUrl || '',
    });
    return this.getProfile(facultyId);
  },

  async getAssignedCourses(facultyId = CURRENT_FACULTY_ID): Promise<Course[]> {
    if (USE_MOCK_DATA) {
      await delay();
      const faculty = MOCK_FACULTY.find((f) => f.id === facultyId);
      const ids = faculty?.assignedCourseIds ?? [];
      return MOCK_COURSES.filter((c) => ids.includes(c.id));
    }
    const offersRes = await apiClient.get<ListResponse<BackendOffering>>(
      '/offerings',
      { params: { limit: 100 } }
    );
    const results = await Promise.all(
      offersRes.data.data.map(async (o) => {
        const crsRes = await apiClient.get<ItemResponse<BackendCourse>>(
          `/courses/${o.courseId}`
        );
        const crs = crsRes.data.data;
        const deptRes = await apiClient
          .get<ItemResponse<BackendDepartment>>(
            `/departments/${crs.departmentId}`
          )
          .catch(() => null);
        return {
          id: o._id, // use offering ID so roster/grades/sessions work directly
          name: `${crs.title} (Sec ${o.section})`,
          code: crs.code,
          departmentId: crs.departmentId,
          departmentName: deptRes?.data.data.name || 'Department',
          semester: Number(o.term.split('-')[1]) || 1,
          credits: 4,
          description: `Term ${o.term} • Section ${o.section}`,
          status: 'Active' as const,
        };
      })
    );
    return results;
  },

  async getMyTimetable(
    facultyId = CURRENT_FACULTY_ID
  ): Promise<TimetableSession[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return MOCK_TIMETABLE.filter((t) => t.facultyId === facultyId);
    }
    const [sessRes, offersRes] = await Promise.all([
      apiClient.get<ListResponse<BackendSession>>('/sessions', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendOffering>>('/offerings', {
        params: { limit: 100 },
      }),
    ]);
    const courseLabels = new Map<string, string>();
    await Promise.all(
      offersRes.data.data.map(async (o) => {
        const crs = await apiClient
          .get<ItemResponse<BackendCourse>>(`/courses/${o.courseId}`)
          .catch(() => null);
        if (crs?.data.data) {
          courseLabels.set(o._id, `${crs.data.data.title} (Sec ${o.section})`);
        }
      })
    );
    return sessRes.data.data.map((s) => ({
      id: s._id,
      departmentId: '',
      departmentName: '',
      courseId: s.offeringId,
      courseName: courseLabels.get(s.offeringId) || 'Assigned Course',
      subject: s.topic || courseLabels.get(s.offeringId) || 'Class Session',
      facultyId,
      facultyName: 'Me',
      classroom: s.room,
      day: toDayOfWeek(s.startsAt),
      startTime: toTimeHHMM(s.startsAt),
      endTime: toTimeHHMM(s.endsAt),
    }));
  },

  async getEnrolledStudentsForCourse(offeringId: string): Promise<Student[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return MOCK_STUDENTS.filter((s) => s.courseId === offeringId);
    }
    const res = await apiClient.get<ListResponse<BackendRosterEntry>>(
      `/offerings/${offeringId}/roster`,
      { params: { limit: 100 } }
    );
    return res.data.data.map((entry) => ({
      id: entry.studentId,
      name: entry.student?.name || 'Student',
      email: entry.student?.studentNumber || entry.studentId,
      phone: entry.student?.studentNumber || '—',
      departmentId: '',
      departmentName: '',
      courseId: offeringId,
      courseName: '',
      semester: 1,
      admissionDate: entry.createdAt ? entry.createdAt.slice(0, 10) : '—',
      enrollmentStatus: 'Active',
    }));
  },

  async getAttendanceRecords(
    facultyId = CURRENT_FACULTY_ID
  ): Promise<AttendanceRecord[]> {
    if (USE_MOCK_DATA) {
      await delay();
      const faculty = MOCK_FACULTY.find((f) => f.id === facultyId);
      const ids = faculty?.assignedCourseIds ?? [];
      return MOCK_ATTENDANCE_RECORDS.filter((r) => ids.includes(r.courseId));
    }
    const [sessions, courses] = await Promise.all([
      this.getMyTimetable(facultyId),
      this.getAssignedCourses(facultyId),
    ]);
    const courseNameMap = new Map(courses.map((c) => [c.id, c.name]));
    const results: AttendanceRecord[] = [];
    await Promise.all(
      sessions.map(async (s) => {
        const res = await apiClient
          .get<ListResponse<BackendAttendanceRow>>(
            `/sessions/${s.id}/attendance`,
            { params: { limit: 100 } }
          )
          .catch(() => null);
        const rows = res?.data.data || [];
        if (rows.length === 0) return;
        const presentCount = rows.filter(
          (r) => r.status === 'PRESENT' || r.status === 'LATE'
        ).length;
        const totalStudents = rows.length;
        results.push({
          id: `ATT-${s.id}`,
          courseId: s.courseId,
          courseName: courseNameMap.get(s.courseId) || s.courseName,
          subject: s.subject,
          sessionId: s.id,
          sessionLabel: `${s.day} ${s.startTime} - ${s.endTime} (${s.classroom})`,
          date: rows[0]?.updatedAt
            ? rows[0].updatedAt.slice(0, 10)
            : new Date().toISOString().slice(0, 10),
          records: rows.map((r) => ({
            studentId: r.studentId,
            studentName: r.studentId,
            status: (r.status === 'ABSENT'
              ? 'Absent'
              : r.status === 'LATE'
                ? 'Late'
                : 'Present') as AttendanceStatus,
          })),
          totalStudents,
          presentCount,
          absentCount: totalStudents - presentCount,
          percentage: totalStudents
            ? Math.round((presentCount / totalStudents) * 100)
            : 0,
          submittedBy: 'Faculty',
        });
      })
    );
    return results;
  },

  async submitAttendance(
    payload: Omit<AttendanceRecord, 'id'>
  ): Promise<AttendanceRecord> {
    if (USE_MOCK_DATA) {
      await delay();
      return { ...payload, id: `ATT-${String(Date.now()).slice(-4)}` };
    }
    await Promise.all(
      payload.records.map((entry) =>
        apiClient.put(
          `/sessions/${payload.sessionId}/attendance/${entry.studentId}`,
          {
            status:
              entry.status === 'Present'
                ? 'PRESENT'
                : entry.status === 'Late'
                  ? 'LATE'
                  : 'ABSENT',
          }
        )
      )
    );
    return { ...payload, id: `ATT-${payload.sessionId}` };
  },

  async getGrades(facultyId = CURRENT_FACULTY_ID): Promise<StudentGrade[]> {
    if (USE_MOCK_DATA) {
      await delay();
      const faculty = MOCK_FACULTY.find((f) => f.id === facultyId);
      const ids = faculty?.assignedCourseIds ?? [];
      return MOCK_GRADES.filter((g) => ids.includes(g.courseId));
    }
    const courses = await this.getAssignedCourses(facultyId);
    const allGrades: StudentGrade[] = [];
    await Promise.all(
      courses.map(async (crs) => {
        const [rosterRes, gradesRes] = await Promise.all([
          apiClient.get<ListResponse<BackendRosterEntry>>(
            `/offerings/${crs.id}/roster`,
            { params: { limit: 100 } }
          ),
          apiClient
            .get<ListResponse<BackendGradeRow>>(`/offerings/${crs.id}/grades`, {
              params: { limit: 100 },
            })
            .catch(() => ({ data: { data: [] as BackendGradeRow[] } })),
        ]);
        const gradeByStudent = new Map(
          gradesRes.data.data.map((g) => [g.studentId, g])
        );
        rosterRes.data.data.forEach((entry) => {
          const existing = gradeByStudent.get(entry.studentId);
          const totalMarks = existing ? existing.marks : 0;
          const internalMarks = Math.min(40, Math.round(totalMarks * 0.4));
          const externalMarks = Math.max(0, totalMarks - internalMarks);
          const calc = calculateGrade(totalMarks);
          allGrades.push({
            id: existing?._id || `${crs.id}:${entry.studentId}`,
            studentId: entry.studentId,
            studentName: entry.student?.name || 'Student',
            courseId: crs.id,
            courseName: crs.name,
            subject: crs.name,
            semester: crs.semester,
            internalMarks,
            externalMarks,
            totalMarks,
            grade: existing?.letter || calc.grade,
            resultStatus: calc.resultStatus,
            publishStatus:
              existing?.status === 'PUBLISHED' ? 'Published' : 'Draft',
          });
        });
      })
    );
    return allGrades;
  },

  async saveGradesDraft(grades: StudentGrade[]): Promise<StudentGrade[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return grades.map((g) => ({ ...g, publishStatus: 'Draft' }));
    }
    const updated: StudentGrade[] = [];
    for (const g of grades) {
      if (g.publishStatus === 'Published') {
        updated.push(g);
        continue;
      }
      const { data } = await apiClient.put<ItemResponse<BackendGradeRow>>(
        `/offerings/${g.courseId}/grades/${g.studentId}`,
        {
          marks: g.totalMarks,
          maxMarks: 100,
          letter: g.grade.slice(0, 4),
        }
      );
      updated.push({
        ...g,
        id: data.data._id,
        publishStatus: 'Draft',
      });
    }
    return updated;
  },

  async publishGrades(grades: StudentGrade[]): Promise<StudentGrade[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return grades.map((g) => ({ ...g, publishStatus: 'Published' }));
    }
    const updated: StudentGrade[] = [];
    for (const g of grades) {
      if (g.publishStatus !== 'Published') {
        await apiClient.put(
          `/offerings/${g.courseId}/grades/${g.studentId}`,
          {
            marks: g.totalMarks,
            maxMarks: 100,
            letter: g.grade.slice(0, 4),
          }
        );
      }
      await apiClient.put(
        `/offerings/${g.courseId}/grades/${g.studentId}/publication`,
        {}
      );
      updated.push({ ...g, publishStatus: 'Published' });
    }
    return updated;
  },

  async getAnnouncements(): Promise<Announcement[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return MOCK_ANNOUNCEMENTS.filter((a) => a.status === 'Published');
    }
    const { data } = await apiClient.get<ListResponse<BackendAnnouncement>>(
      '/announcements',
      { params: { limit: 100 } }
    );
    return data.data.map((a) => ({
      id: a._id,
      title: a.title,
      content: a.message,
      category: a.audience === 'FACULTY' ? 'Important' : 'General',
      priority: a.audience === 'FACULTY' ? 'High' : 'Medium',
      status: 'Published',
      date: a.createdAt.slice(0, 10),
      author: 'Admin Office',
      authorRole: 'Admin',
    }));
  },
};
