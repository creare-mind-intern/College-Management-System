import { apiClient, USE_MOCK_DATA } from '@/lib/api-client';
import {
  MOCK_ANNOUNCEMENTS,
  MOCK_COURSES,
  MOCK_DEPARTMENTS,
  MOCK_FACULTY,
  MOCK_STUDENTS,
  MOCK_TIMETABLE,
} from '@/data/mockData';
import type {
  Announcement,
  Course,
  DayOfWeek,
  Department,
  FacultyMember,
  Student,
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
  const idx = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  if (idx === 0) return 'Monday';
  return DAYS_OF_WEEK[idx - 1] || 'Monday';
}

function toTimeHHMM(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function nextIsoForDayAndTime(day: DayOfWeek, hhmm: string): string {
  const targetIdx = DAYS_OF_WEEK.indexOf(day) + 1; // 1 = Mon ... 6 = Sat
  const now = new Date();
  const diff = (targetIdx - now.getDay() + 7) % 7;
  const target = new Date(now);
  target.setDate(now.getDate() + diff);
  const [h, m] = hhmm.split(':').map(Number);
  target.setHours(h || 9, m || 0, 0, 0);
  return target.toISOString();
}

interface BackendDepartment {
  _id: string;
  name: string;
  code: string;
}

interface BackendCourse {
  _id: string;
  title: string;
  code: string;
  departmentId: string;
}

interface BackendUser {
  _id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'FACULTY' | 'STUDENT';
  departmentId?: string;
  studentNumber?: string;
  createdAt?: string;
}

interface BackendOffering {
  _id: string;
  courseId: string;
  facultyId: string;
  term: string;
  section: string;
}

interface BackendSession {
  _id: string;
  offeringId: string;
  startsAt: string;
  endsAt: string;
  room: string;
  topic?: string;
}

interface BackendAnnouncement {
  _id: string;
  title: string;
  message: string;
  audience: 'ALL' | 'STUDENT' | 'FACULTY';
  createdAt: string;
}

interface ListResponse<T> {
  data: T[];
  pagination?: { page: number; limit: number; total: number };
}

interface ItemResponse<T> {
  data: T;
}

export const adminService = {
  async getDepartments(): Promise<Department[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return [...MOCK_DEPARTMENTS];
    }
    const [deptRes, usersRes] = await Promise.all([
      apiClient.get<ListResponse<BackendDepartment>>('/departments', {
        params: { limit: 100 },
      }),
      apiClient
        .get<ListResponse<BackendUser>>('/users', { params: { limit: 100 } })
        .catch(() => ({ data: { data: [] as BackendUser[] } })),
    ]);
    const users = usersRes.data.data || [];
    return deptRes.data.data.map((d) => ({
      id: d._id,
      name: d.name,
      code: d.code,
      hod:
        users.find((u) => u.role === 'FACULTY' && u.departmentId === d._id)
          ?.name || 'Not Assigned',
      description: `${d.name} (${d.code}) academic department.`,
      status: 'Active',
      facultyCount: users.filter(
        (u) => u.role === 'FACULTY' && u.departmentId === d._id
      ).length,
      studentCount: users.filter(
        (u) => u.role === 'STUDENT' && u.departmentId === d._id
      ).length,
    }));
  },

  async createDepartment(payload: Omit<Department, 'id'>): Promise<Department> {
    if (USE_MOCK_DATA) {
      await delay();
      return { ...payload, id: `DEPT-${String(Date.now()).slice(-4)}` };
    }
    const { data } = await apiClient.post<ItemResponse<BackendDepartment>>(
      '/departments',
      {
        name: payload.name,
        code: payload.code.toUpperCase(),
      }
    );
    const d = data.data;
    return {
      ...payload,
      id: d._id,
      name: d.name,
      code: d.code,
      status: 'Active',
      facultyCount: 0,
      studentCount: 0,
    };
  },

  async updateDepartment(
    id: string,
    payload: Partial<Department>
  ): Promise<Department> {
    if (USE_MOCK_DATA) {
      await delay();
      return { id, ...payload } as Department;
    }
    const { data } = await apiClient.patch<ItemResponse<BackendDepartment>>(
      `/departments/${id}`,
      { name: payload.name }
    );
    const d = data.data;
    return {
      id: d._id,
      name: d.name,
      code: d.code,
      hod: payload.hod || 'Not Assigned',
      description: payload.description || '',
      status: 'Active',
    };
  },

  async deleteDepartment(id: string): Promise<void> {
    if (USE_MOCK_DATA) {
      await delay();
      return;
    }
    await apiClient.delete(`/departments/${id}`);
  },

  async getCourses(): Promise<Course[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return [...MOCK_COURSES];
    }
    const [courseRes, deptRes] = await Promise.all([
      apiClient.get<ListResponse<BackendCourse>>('/courses', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendDepartment>>('/departments', {
        params: { limit: 100 },
      }),
    ]);
    const deptMap = new Map(deptRes.data.data.map((d) => [d._id, d.name]));
    return courseRes.data.data.map((c) => {
      const ext = c as BackendCourse & {
        semester?: number;
        credits?: number;
        description?: string;
      };
      return {
        id: ext._id,
        name: ext.title,
        code: ext.code,
        departmentId: ext.departmentId,
        departmentName: deptMap.get(ext.departmentId) || 'Department',
        semester: ext.semester || 1,
        credits: ext.credits || 4,
        description: ext.description || `${ext.title} (${ext.code})`,
        status: 'Active',
      };
    });
  },

  async createCourse(payload: Omit<Course, 'id'>): Promise<Course> {
    if (USE_MOCK_DATA) {
      await delay();
      return { ...payload, id: `CRS-${String(Date.now()).slice(-4)}` };
    }
    const { data } = await apiClient.post<ItemResponse<BackendCourse>>(
      '/courses',
      {
        code: payload.code.toUpperCase(),
        title: payload.name,
        departmentId: payload.departmentId,
        semester: payload.semester,
        credits: payload.credits,
        description: payload.description,
      }
    );
    const c = data.data;
    return {
      ...payload,
      id: c._id,
      name: c.title,
      code: c.code,
      departmentId: c.departmentId,
      status: 'Active',
    };
  },

  async updateCourse(id: string, payload: Partial<Course>): Promise<Course> {
    if (USE_MOCK_DATA) {
      await delay();
      return { id, ...payload } as Course;
    }
    const { data } = await apiClient.patch<ItemResponse<BackendCourse>>(
      `/courses/${id}`,
      {
        title: payload.name,
        ...(payload.semester ? { semester: payload.semester } : {}),
        ...(payload.credits ? { credits: payload.credits } : {}),
        ...(payload.description ? { description: payload.description } : {}),
      }
    );
    const c = data.data;
    return {
      id: c._id,
      name: c.title,
      code: c.code,
      departmentId: c.departmentId,
      departmentName: payload.departmentName || '',
      semester: payload.semester || 1,
      credits: payload.credits || 4,
      description: payload.description || `${c.title} (${c.code})`,
      status: 'Active',
    };
  },

  async deleteCourse(id: string): Promise<void> {
    if (USE_MOCK_DATA) {
      await delay();
      return;
    }
    await apiClient.delete(`/courses/${id}`);
  },

  async getStudents(): Promise<Student[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return [...MOCK_STUDENTS];
    }
    const [usersRes, deptRes, enrollRes, offerRes, courseRes] =
      await Promise.all([
        apiClient.get<ListResponse<BackendUser>>('/users', {
          params: { role: 'STUDENT', limit: 100 },
        }),
        apiClient.get<ListResponse<BackendDepartment>>('/departments', {
          params: { limit: 100 },
        }),
        apiClient.get<
          ListResponse<{ offeringId: string; studentId: string }>
        >('/enrollments', { params: { limit: 100 } }),
        apiClient.get<ListResponse<BackendOffering>>('/offerings', {
          params: { limit: 100 },
        }),
        apiClient.get<ListResponse<BackendCourse>>('/courses', {
          params: { limit: 100 },
        }),
      ]);

    const deptMap = new Map(deptRes.data.data.map((d) => [d._id, d.name]));
    const courseMap = new Map(courseRes.data.data.map((c) => [c._id, c]));
    const offerMap = new Map(offerRes.data.data.map((o) => [o._id, o]));
    const enrollByStudent = new Map<string, string>();
    enrollRes.data.data.forEach((e) => {
      if (!enrollByStudent.has(e.studentId)) {
        enrollByStudent.set(e.studentId, e.offeringId);
      }
    });

    return usersRes.data.data.map((u) => {
      const offeringId = enrollByStudent.get(u._id);
      const offering = offeringId ? offerMap.get(offeringId) : undefined;
      const course = offering ? courseMap.get(offering.courseId) : undefined;
      return {
        id: u._id,
        name: u.name,
        email: u.email,
        phone: u.studentNumber || '—',
        departmentId: u.departmentId || '',
        departmentName: u.departmentId
          ? deptMap.get(u.departmentId) || 'Department'
          : '—',
        courseId: course?._id || '',
        courseName: course?.title || 'Unassigned',
        semester: 1,
        admissionDate: u.createdAt
          ? u.createdAt.slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        enrollmentStatus: offeringId ? 'Active' : 'Pending',
      };
    });
  },

  async createStudent(payload: Omit<Student, 'id'>): Promise<Student> {
    if (USE_MOCK_DATA) {
      await delay();
      return { ...payload, id: `STU-2026-${String(Date.now()).slice(-3)}` };
    }
    const studentNumber = `STU-${String(Date.now()).slice(-6)}`;
    const tempPassword = `Welcome@${String(Date.now()).slice(-6)}`;
    const { data } = await apiClient.post<ItemResponse<BackendUser>>('/users', {
      name: payload.name,
      email: payload.email.toLowerCase(),
      password: tempPassword,
      role: 'STUDENT',
      departmentId: payload.departmentId,
      studentNumber,
    });
    const u = data.data;
    if (payload.courseId) {
      const offerRes = await apiClient.get<ListResponse<BackendOffering>>(
        '/offerings',
        { params: { courseId: payload.courseId, limit: 1 } }
      );
      const offering = offerRes.data.data[0];
      if (offering) {
        await apiClient
          .post('/enrollments', {
            offeringId: offering._id,
            studentId: u._id,
          })
          .catch(() => {});
      }
    }
    return {
      ...payload,
      id: u._id,
      phone: u.studentNumber || payload.phone,
      admissionDate: u.createdAt
        ? u.createdAt.slice(0, 10)
        : payload.admissionDate,
    };
  },

  async updateStudent(id: string, payload: Partial<Student>): Promise<Student> {
    if (USE_MOCK_DATA) {
      await delay();
      return { id, ...payload } as Student;
    }
    await apiClient.patch(`/users/${id}`, {
      ...(payload.name ? { name: payload.name } : {}),
      ...(payload.email ? { email: payload.email.toLowerCase() } : {}),
      ...(payload.departmentId ? { departmentId: payload.departmentId } : {}),
      ...(payload.phone ? { phone: payload.phone } : {}),
    });
    if (payload.courseId) {
      const offerRes = await apiClient.get<ListResponse<BackendOffering>>(
        '/offerings',
        { params: { courseId: payload.courseId, limit: 1 } }
      );
      const offering = offerRes.data.data[0];
      if (offering) {
        await apiClient
          .post('/enrollments', {
            offeringId: offering._id,
            studentId: id,
          })
          .catch(() => {});
      }
    }
    return { id, ...payload } as Student;
  },

  async getFaculty(): Promise<FacultyMember[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return [...MOCK_FACULTY];
    }
    const [usersRes, deptRes, offerRes, courseRes] = await Promise.all([
      apiClient.get<ListResponse<BackendUser>>('/users', {
        params: { role: 'FACULTY', limit: 100 },
      }),
      apiClient.get<ListResponse<BackendDepartment>>('/departments', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendOffering>>('/offerings', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendCourse>>('/courses', {
        params: { limit: 100 },
      }),
    ]);

    const deptMap = new Map(deptRes.data.data.map((d) => [d._id, d.name]));
    const courseMap = new Map(courseRes.data.data.map((c) => [c._id, c]));

    return usersRes.data.data.map((u) => {
      const assignedOffers = offerRes.data.data.filter(
        (o) => o.facultyId === u._id
      );
      const assignedCourseIds = assignedOffers.map((o) => o.courseId);
      const assignedCourses = assignedCourseIds
        .map((cid) => courseMap.get(cid)?.title)
        .filter((v): v is string => Boolean(v));
      return {
        id: u._id,
        name: u.name,
        email: u.email,
        phone: '—',
        designation: 'Faculty Member',
        departmentId: u.departmentId || '',
        departmentName: u.departmentId
          ? deptMap.get(u.departmentId) || 'Department'
          : '—',
        assignedCourseIds,
        assignedCourses,
        status: 'Active',
        joiningDate: u.createdAt ? u.createdAt.slice(0, 10) : '—',
        qualification: 'Faculty',
        officeRoom: 'Main Academic Block',
      };
    });
  },

  async getTimetable(): Promise<TimetableSession[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return [...MOCK_TIMETABLE];
    }
    const [sessRes, offerRes, courseRes, deptRes, usersRes] = await Promise.all([
      apiClient.get<ListResponse<BackendSession>>('/sessions', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendOffering>>('/offerings', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendCourse>>('/courses', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendDepartment>>('/departments', {
        params: { limit: 100 },
      }),
      apiClient.get<ListResponse<BackendUser>>('/users', {
        params: { role: 'FACULTY', limit: 100 },
      }),
    ]);

    const offerMap = new Map(offerRes.data.data.map((o) => [o._id, o]));
    const courseMap = new Map(courseRes.data.data.map((c) => [c._id, c]));
    const deptMap = new Map(deptRes.data.data.map((d) => [d._id, d.name]));
    const facMap = new Map(usersRes.data.data.map((u) => [u._id, u.name]));

    return sessRes.data.data.map((s) => {
      const offering = offerMap.get(s.offeringId);
      const course = offering ? courseMap.get(offering.courseId) : undefined;
      return {
        id: s._id,
        departmentId: course?.departmentId || '',
        departmentName: course?.departmentId
          ? deptMap.get(course.departmentId) || 'Department'
          : '—',
        courseId: course?._id || '',
        courseName: course?.title || 'Course',
        subject: s.topic || course?.title || 'Lecture Session',
        facultyId: offering?.facultyId || '',
        facultyName: offering?.facultyId
          ? facMap.get(offering.facultyId) || 'Faculty'
          : '—',
        classroom: s.room,
        day: toDayOfWeek(s.startsAt),
        startTime: toTimeHHMM(s.startsAt),
        endTime: toTimeHHMM(s.endsAt),
      };
    });
  },

  async createTimetableSession(
    payload: Omit<TimetableSession, 'id'>
  ): Promise<TimetableSession> {
    if (USE_MOCK_DATA) {
      await delay();
      return { ...payload, id: `TT-${String(Date.now()).slice(-4)}` };
    }
    const offerRes = await apiClient.get<ListResponse<BackendOffering>>(
      '/offerings',
      { params: { courseId: payload.courseId, limit: 10 } }
    );
    let offering = offerRes.data.data.find(
      (o) => o.facultyId === payload.facultyId
    );
    if (!offering && offerRes.data.data.length > 0) {
      offering = offerRes.data.data[0];
    }
    if (!offering) {
      const createdOffer = await apiClient.post<ItemResponse<BackendOffering>>(
        '/offerings',
        {
          courseId: payload.courseId,
          facultyId: payload.facultyId,
          term: `${new Date().getUTCFullYear()}-2`,
          section: 'A',
        }
      );
      offering = createdOffer.data.data;
    }

    const startsAt = nextIsoForDayAndTime(payload.day, payload.startTime);
    const endsAt = nextIsoForDayAndTime(payload.day, payload.endTime);

    const { data } = await apiClient.post<ItemResponse<BackendSession>>(
      '/sessions',
      {
        offeringId: offering._id,
        startsAt,
        endsAt,
        room: payload.classroom,
        topic: payload.subject,
      }
    );
    return { ...payload, id: data.data._id };
  },

  async updateTimetableSession(
    id: string,
    payload: Partial<TimetableSession>
  ): Promise<TimetableSession> {
    if (USE_MOCK_DATA) {
      await delay();
      return { id, ...payload } as TimetableSession;
    }
    const body: Record<string, string> = {};
    if (payload.day && payload.startTime) {
      body.startsAt = nextIsoForDayAndTime(payload.day, payload.startTime);
    }
    if (payload.day && payload.endTime) {
      body.endsAt = nextIsoForDayAndTime(payload.day, payload.endTime);
    }
    if (payload.classroom) body.room = payload.classroom;
    if (payload.subject) body.topic = payload.subject;
    await apiClient.patch(`/sessions/${id}`, body);
    return { id, ...payload } as TimetableSession;
  },

  async deleteTimetableSession(id: string): Promise<void> {
    if (USE_MOCK_DATA) {
      await delay();
      return;
    }
    await apiClient.delete(`/sessions/${id}`);
  },

  async getAnnouncements(): Promise<Announcement[]> {
    if (USE_MOCK_DATA) {
      await delay();
      return [...MOCK_ANNOUNCEMENTS];
    }
    const { data } = await apiClient.get<ListResponse<BackendAnnouncement>>(
      '/announcements',
      { params: { limit: 100 } }
    );
    return data.data.map((a) => {
      const ext = a as BackendAnnouncement & { status?: 'DRAFT' | 'PUBLISHED' };
      return {
        id: ext._id,
        title: ext.title,
        content: ext.message,
        category:
          ext.audience === 'STUDENT'
            ? 'Academic'
            : ext.audience === 'FACULTY'
              ? 'Important'
              : 'General',
        priority: ext.audience === 'ALL' ? 'Medium' : 'High',
        status: ext.status === 'DRAFT' ? 'Draft' : 'Published',
        date: ext.createdAt.slice(0, 10),
        author: 'Admin Office',
        authorRole: 'Admin',
      };
    });
  },

  async createAnnouncement(
    payload: Omit<Announcement, 'id'>
  ): Promise<Announcement> {
    if (USE_MOCK_DATA) {
      await delay();
      return { ...payload, id: `ANN-${String(Date.now()).slice(-4)}` };
    }
    const audience =
      payload.category === 'Academic'
        ? 'STUDENT'
        : payload.category === 'Important'
          ? 'FACULTY'
          : 'ALL';
    const { data } = await apiClient.post<ItemResponse<BackendAnnouncement>>(
      '/announcements',
      {
        title: payload.title,
        message: payload.content,
        audience,
        status: payload.status === 'Draft' ? 'DRAFT' : 'PUBLISHED',
      }
    );
    const a = data.data;
    return {
      ...payload,
      id: a._id,
      date: a.createdAt.slice(0, 10),
    };
  },

  async updateAnnouncement(
    id: string,
    payload: Partial<Announcement>
  ): Promise<Announcement> {
    if (USE_MOCK_DATA) {
      await delay();
      return { id, ...payload } as Announcement;
    }
    const audience =
      payload.category === 'Academic'
        ? 'STUDENT'
        : payload.category === 'Important'
          ? 'FACULTY'
          : 'ALL';
    await apiClient.patch(`/announcements/${id}`, {
      ...(payload.title ? { title: payload.title } : {}),
      ...(payload.content ? { message: payload.content } : {}),
      audience,
      ...(payload.status
        ? { status: payload.status === 'Draft' ? 'DRAFT' : 'PUBLISHED' }
        : {}),
    });
    return { id, ...payload } as Announcement;
  },

  async deleteAnnouncement(id: string): Promise<void> {
    if (USE_MOCK_DATA) {
      await delay();
      return;
    }
    await apiClient.delete(`/announcements/${id}`);
  },

  async getSemesterReport(threshold = 75) {
    if (USE_MOCK_DATA) {
      await delay();
      return { threshold, offerings: [], attendanceAlerts: [] };
    }
    const { data } = await apiClient.get<{
      data: {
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
      };
    }>('/reports/semester', { params: { threshold } });
    return data.data;
  },
};
