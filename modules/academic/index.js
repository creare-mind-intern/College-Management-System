import { Router } from 'express';
import { z } from 'zod';
import { getClassSession, getEnrollment, getOffering } from '../../src/access.js';
import { allow } from '../../src/auth.js';
import { body, get, id, insert, list, notFound, paging, pathId, query, search, text, update } from '../../src/http.js';
import { gradeRoutes } from './grades.js';
import { studentDashboard } from './dashboard.js';

const attendanceStatus = z.enum(['PRESENT', 'ABSENT', 'LATE']);
const audience = z.enum(['ALL', 'STUDENT', 'FACULTY']);

export async function createAcademicIndexes(db) {
  const index = (collection, keys, options) => db.collection(collection).createIndex(keys, options);
  await Promise.all([
    index('attendance', { sessionId: 1, studentId: 1 }, { unique: true }),
    index('attendance', { studentId: 1, updatedAt: -1 }),
    index('grades', { offeringId: 1, studentId: 1 }, { unique: true }),
    index('grades', { studentId: 1, status: 1, publishedAt: -1 }),
    index('announcements', { audience: 1, createdAt: -1 }),
  ]);
}

export function announcementAudience(user) {
  if (user.role === 'ADMIN') return {};
  return { audience: { $in: ['ALL', user.role] } };
}

export function academicRoutes(db) {
  const router = Router();
  const attendance = db.collection('attendance');
  const announcements = db.collection('announcements');

  router.get('/sessions/:id/attendance', async (req, res) => {
    const sessionId = pathId(req);
    await getClassSession(db, sessionId, req.user);
    const options = query(req, paging.omit({ q: true }).extend({ status: attendanceStatus.optional() }));
    const filters = { sessionId };
    if (req.user.role === 'STUDENT') filters.studentId = req.user._id;
    if (options.status) filters.status = options.status;
    res.json(await list(attendance, filters, options, { createdAt: 1 }));
  });

  router.put('/sessions/:id/attendance/:studentId', allow('FACULTY'), async (req, res) => {
    const sessionId = pathId(req);
    const studentId = pathId(req, 'studentId');
    const { status } = body(req, z.strictObject({ status: attendanceStatus }));
    const session = await getClassSession(db, sessionId, req.user);
    const enrollment = await getEnrollment(db, session.offeringId, studentId);
    const key = { sessionId, studentId };
    const now = new Date();
    const changes = {
      $set: { status, updatedAt: now, updatedBy: req.user._id },
      $setOnInsert: { offeringId: session.offeringId, enrollmentId: enrollment._id,
        createdAt: now, createdBy: req.user._id },
    };
    let data;
    try {
      data = await attendance.findOneAndUpdate(key, changes, { upsert: true, returnDocument: 'after' });
    } catch (error) {
      if (error.code !== 11000) throw error;
      data = await attendance.findOneAndUpdate(key, changes, { returnDocument: 'after' });
      if (!data) throw error;
    }
    res.json({ data });
  });

  router.get('/students/me/attendance', allow('STUDENT'), async (req, res) => {
    const options = query(req, paging.omit({ q: true }).extend({
      offeringId: id.optional(), status: attendanceStatus.optional(),
    }));
    const filters = { studentId: req.user._id };
    if (options.offeringId) {
      await getOffering(db, options.offeringId, req.user);
      filters.offeringId = options.offeringId;
    }
    if (options.status) filters.status = options.status;
    res.json(await list(attendance, filters, options, { updatedAt: -1 }));
  });

  router.use(gradeRoutes(db));
  router.get('/announcements', async (req, res) => {
    const options = query(req, paging.extend({ audience: audience.optional(), status: z.enum(['DRAFT', 'PUBLISHED']).optional() }));
    const filters = { ...announcementAudience(req.user), ...search(options.q, ['title', 'message']) };
    if (req.user.role !== 'ADMIN') {
      filters.$or = [{ status: 'PUBLISHED' }, { status: { $exists: false } }];
    } else if (options.status) {
      filters.status = options.status;
    }
    const selected = options.audience ? { $and: [filters, { audience: options.audience }] } : filters;
    res.json(await list(announcements, selected, options, { createdAt: -1 }));
  });
  router.get('/announcements/:id', async (req, res) => {
    const filters = { _id: pathId(req), ...announcementAudience(req.user) };
    if (req.user.role !== 'ADMIN') {
      filters.$or = [{ status: 'PUBLISHED' }, { status: { $exists: false } }];
    }
    res.json({ data: await get(announcements, filters, 'Announcement') });
  });
  router.post('/announcements', allow('ADMIN'), async (req, res) => {
    const input = body(req, z.strictObject({
      title: text(120),
      message: text(2000),
      audience,
      status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
    }));
    const payload = { ...input, status: input.status ?? 'PUBLISHED' };
    res.status(201).json({ data: await insert(announcements, payload, req.user) });
  });
  router.patch('/announcements/:id', allow('ADMIN'), async (req, res) => {
    const input = body(req, z.strictObject({
      title: text(120).optional(),
      message: text(2000).optional(),
      audience: audience.optional(),
      status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
    }));
    res.json({ data: await update(announcements, { _id: pathId(req) }, input, 'Announcement') });
  });
  router.delete('/announcements/:id', allow('ADMIN'), async (req, res) => {
    const result = await announcements.deleteOne({ _id: pathId(req) });
    if (!result.deletedCount) throw notFound('Announcement');
    res.status(204).end();
  });

  router.get('/reports/semester', allow('ADMIN', 'FACULTY'), async (req, res) => {
    const options = query(req, z.strictObject({
      term: z.string().regex(/^\d{4}-[12]$/).optional(),
      threshold: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
    }));
    const threshold = options.threshold ?? 75;
    const offerFilter = {};
    if (options.term) offerFilter.term = options.term;
    if (req.user.role === 'FACULTY') offerFilter.facultyId = req.user._id;
    const offerings = await db.collection('offerings').find(offerFilter).toArray();
    const offeringIds = offerings.map((o) => o._id);
    const [courses, enrollments, sessions, attRows, gradeRows, students] = await Promise.all([
      db.collection('courses').find({ _id: { $in: offerings.map((o) => o.courseId) } }).toArray(),
      db.collection('enrollments').find({ offeringId: { $in: offeringIds } }).toArray(),
      db.collection('classSessions').find({ offeringId: { $in: offeringIds } }).toArray(),
      db.collection('attendance').find({ offeringId: { $in: offeringIds } }).toArray(),
      db.collection('grades').find({ offeringId: { $in: offeringIds } }).toArray(),
      db.collection('users').find({ role: 'STUDENT' }, { projection: { name: 1, studentNumber: 1, email: 1 } }).toArray(),
    ]);
    const courseMap = new Map(courses.map((c) => [String(c._id), c]));
    const studentMap = new Map(students.map((s) => [String(s._id), s]));
    const alerts = [];
    const summary = offerings.map((o) => {
      const oId = String(o._id);
      const oEnroll = enrollments.filter((e) => String(e.offeringId) === oId);
      const oSess = sessions.filter((s) => String(s.offeringId) === oId);
      const oAtt = attRows.filter((a) => String(a.offeringId) === oId);
      const oGrades = gradeRows.filter((g) => String(g.offeringId) === oId && g.status === 'PUBLISHED');
      const attended = oAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
      const attendanceRate = oAtt.length ? Math.round((attended / oAtt.length) * 100) : null;
      const avgMarks = oGrades.length
        ? Math.round(oGrades.reduce((sum, g) => sum + (g.marks / g.maxMarks) * 100, 0) / oGrades.length)
        : null;
      oEnroll.forEach((e) => {
        const sAtt = oAtt.filter((a) => String(a.studentId) === String(e.studentId));
        if (sAtt.length === 0) return;
        const sPres = sAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
        const pct = Math.round((sPres / sAtt.length) * 100);
        if (pct < threshold) {
          const st = studentMap.get(String(e.studentId));
          const crs = courseMap.get(String(o.courseId));
          alerts.push({
            offeringId: oId,
            courseCode: crs?.code || '',
            courseTitle: crs?.title || '',
            studentId: String(e.studentId),
            studentName: st?.name || 'Student',
            studentNumber: st?.studentNumber || '',
            percentage: pct,
            threshold,
          });
        }
      });
      const crs = courseMap.get(String(o.courseId));
      return {
        offeringId: oId,
        term: o.term,
        section: o.section,
        courseCode: crs?.code || '',
        courseTitle: crs?.title || '',
        enrolledCount: oEnroll.length,
        sessionCount: oSess.length,
        attendanceRate,
        publishedGradesCount: oGrades.length,
        avgMarksPercent: avgMarks,
      };
    });
    res.json({ data: { threshold, offerings: summary, attendanceAlerts: alerts } });
  });

  router.get('/students/me/dashboard', allow('STUDENT'), async (req, res) => {
    res.json({ data: await studentDashboard(db, req.user, announcementAudience(req.user)) });
  });

  return router;
}
