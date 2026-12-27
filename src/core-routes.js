import { Router } from 'express';
import { z } from 'zod';
import { accessibleOfferingIds, getClassSession, getOffering } from './access.js';
import { allow, email, hashPassword, password, publicUser } from './auth.js';
import {
  body, conflict, date, get, id, insert, invalid, list, notFound, paging, pathId, query, role, search, text, update,
} from './http.js';

const admin = allow('ADMIN');
const code = text(20).pipe(z.string().regex(/^[a-z0-9-]+$/i))
  .transform((value) => value.toUpperCase());
const term = z.string().regex(/^\d{4}-[12]$/, 'Use YYYY-1 or YYYY-2');
const userInput = z.strictObject({
  email, password, role, name: text(100), departmentId: id.optional(),
  studentNumber: code.optional(),
}).superRefine((values, context) => {
  if (values.role !== 'ADMIN' && !values.departmentId) {
    context.addIssue({ code: 'custom', path: ['departmentId'], message: 'Department is required.' });
  }
  if ((values.role === 'STUDENT') !== Boolean(values.studentNumber)) {
    context.addIssue({ code: 'custom', path: ['studentNumber'],
      message: 'Student number is required for students and only valid for students.' });
  }
});

export function coreRoutes(db) {
  const router = Router();
  const departments = db.collection('departments');
  const courses = db.collection('courses');
  const users = db.collection('users');
  const offerings = db.collection('offerings');
  const enrollments = db.collection('enrollments');
  const sessions = db.collection('classSessions');

  router.get('/departments', async (req, res) => {
    const options = query(req, paging);
    res.json(await list(departments, search(options.q, ['name', 'code']), options, { code: 1 }));
  });
  router.get('/departments/:id', async (req, res) => {
    res.json({ data: await get(departments, { _id: pathId(req) }, 'Department') });
  });
  router.post('/departments', admin, async (req, res) => {
    const input = body(req, z.strictObject({ name: text(120), code }));
    res.status(201).json({ data: await insert(departments, input, req.user) });
  });
  router.patch('/departments/:id', admin, async (req, res) => {
    const input = body(req, z.strictObject({ name: text(120) }));
    res.json({ data: await update(departments, { _id: pathId(req) }, input, 'Department') });
  });
  router.delete('/departments/:id', admin, async (req, res) => {
    const departmentId = pathId(req);
    await get(departments, { _id: departmentId }, 'Department');
    const [courseRef, userRef] = await Promise.all([
      courses.findOne({ departmentId }),
      users.findOne({ departmentId }),
    ]);
    if (courseRef || userRef) {
      throw conflict('Cannot delete a department that has linked courses or users.');
    }
    const result = await departments.deleteOne({ _id: departmentId });
    if (!result.deletedCount) throw notFound('Department');
    res.status(204).end();
  });

  router.get('/courses', async (req, res) => {
    const { departmentId, ...options } = query(req, paging.extend({ departmentId: id.optional() }));
    const filters = search(options.q, ['title', 'code']);
    if (departmentId) filters.departmentId = departmentId;
    res.json(await list(courses, filters, options, { code: 1 }));
  });
  router.get('/courses/:id', async (req, res) => {
    res.json({ data: await get(courses, { _id: pathId(req) }, 'Course') });
  });
  router.post('/courses', admin, async (req, res) => {
    const input = body(req, z.strictObject({
      code,
      title: text(150),
      departmentId: id,
      semester: z.number().int().min(1).max(8).optional(),
      credits: z.number().int().min(1).max(10).optional(),
      description: text(500).optional(),
    }));
    await get(departments, { _id: input.departmentId }, 'Department');
    res.status(201).json({ data: await insert(courses, input, req.user) });
  });
  router.patch('/courses/:id', admin, async (req, res) => {
    const input = body(req, z.strictObject({
      title: text(150).optional(),
      semester: z.number().int().min(1).max(8).optional(),
      credits: z.number().int().min(1).max(10).optional(),
      description: text(500).optional(),
    }));
    res.json({ data: await update(courses, { _id: pathId(req) }, input, 'Course') });
  });
  router.delete('/courses/:id', admin, async (req, res) => {
    const courseId = pathId(req);
    await get(courses, { _id: courseId }, 'Course');
    const offeringRef = await offerings.findOne({ courseId });
    if (offeringRef) {
      throw conflict('Cannot delete a course that has active offerings.');
    }
    const result = await courses.deleteOne({ _id: courseId });
    if (!result.deletedCount) throw notFound('Course');
    res.status(204).end();
  });

  router.get('/users', admin, async (req, res) => {
    const { role: selectedRole, departmentId, ...options } = query(req, paging.extend({
      role: role.optional(), departmentId: id.optional(),
    }));
    const filters = search(options.q, ['name', 'email', 'studentNumber']);
    if (selectedRole) filters.role = selectedRole;
    if (departmentId) filters.departmentId = departmentId;
    res.json(await list(users, filters, options, { name: 1 }, publicUser));
  });
  router.get('/users/:id', admin, async (req, res) => {
    res.json({ data: await get(users, { _id: pathId(req) }, 'User', publicUser) });
  });
  router.post('/users', admin, async (req, res) => {
    const { password: plaintext, ...profile } = body(req, userInput);
    if (profile.departmentId) await get(departments, { _id: profile.departmentId }, 'Department');
    const account = await insert(users, { ...profile, passwordHash: await hashPassword(plaintext) }, req.user);
    const { passwordHash, createdBy, ...data } = account;
    res.status(201).json({ data });
  });
  router.patch('/users/:id', admin, async (req, res) => {
    const userId = pathId(req);
    const input = body(req, z.strictObject({
      name: text(100).optional(),
      email: email.optional(),
      departmentId: id.optional(),
      phone: z.string().trim().max(30).optional(),
    }));
    if (input.departmentId) await get(departments, { _id: input.departmentId }, 'Department');
    const document = await users.findOneAndUpdate(
      { _id: userId },
      { $set: { ...input, updatedAt: new Date() } },
      { returnDocument: 'after', projection: publicUser }
    );
    if (!document) throw notFound('User');
    res.json({ data: document });
  });

  router.get('/offerings', async (req, res) => {
    const options = query(req, paging.omit({ q: true }).extend({
      term: term.optional(), courseId: id.optional(), facultyId: id.optional(),
    }));
    const filters = {};
    if (options.facultyId) filters.facultyId = options.facultyId;
    if (req.user.role === 'FACULTY') filters.$and = [{ facultyId: req.user._id }];
    if (req.user.role === 'STUDENT') filters._id = { $in: await accessibleOfferingIds(db, req.user) };
    if (options.courseId) filters.courseId = options.courseId;
    if (options.term) filters.term = options.term;
    res.json(await list(offerings, filters, options, { term: -1, section: 1 }));
  });
  router.get('/offerings/:id', async (req, res) => {
    res.json({ data: await getOffering(db, pathId(req), req.user) });
  });
  router.post('/offerings', admin, async (req, res) => {
    const input = body(req, z.strictObject({ courseId: id, facultyId: id, term, section: code }));
    await Promise.all([
      get(courses, { _id: input.courseId }, 'Course'),
      get(users, { _id: input.facultyId, role: 'FACULTY' }, 'Faculty member'),
    ]);
    res.status(201).json({ data: await insert(offerings, input, req.user) });
  });

  router.get('/enrollments', async (req, res) => {
    const options = query(req, paging.omit({ q: true }).extend({
      offeringId: id.optional(), studentId: id.optional(),
    }));
    const filters = {};
    if (options.offeringId) {
      await getOffering(db, options.offeringId, req.user);
      filters.offeringId = options.offeringId;
    } else if (req.user.role === 'FACULTY') {
      filters.offeringId = { $in: await accessibleOfferingIds(db, req.user) };
    }
    if (options.studentId) filters.studentId = options.studentId;
    if (req.user.role === 'STUDENT') filters.$and = [{ studentId: req.user._id }];
    res.json(await list(enrollments, filters, options, { createdAt: -1 }));
  });
  router.get('/offerings/:id/roster', allow('ADMIN', 'FACULTY'), async (req, res) => {
    const offeringId = pathId(req);
    await getOffering(db, offeringId, req.user);
    const entries = await list(enrollments, { offeringId }, query(req, paging.omit({ q: true })),
      { createdAt: 1 });
    const students = await users.find({ _id: { $in: entries.data.map(({ studentId }) => studentId) } },
      { projection: { name: 1, studentNumber: 1 } }).toArray();
    const profiles = new Map(students.map((student) => [String(student._id), student]));
    const data = entries.data.map((entry) => ({ ...entry, student: profiles.get(String(entry.studentId)) }));
    res.json({ ...entries, data });
  });
  router.post('/enrollments', admin, async (req, res) => {
    const input = body(req, z.strictObject({ offeringId: id, studentId: id }));
    await Promise.all([
      getOffering(db, input.offeringId, req.user),
      get(users, { _id: input.studentId, role: 'STUDENT' }, 'Student'),
    ]);
    res.status(201).json({ data: await insert(enrollments, input, req.user) });
  });

  router.get('/sessions', async (req, res) => {
    const options = query(req, paging.extend({
      offeringId: id.optional(), from: date.optional(), to: date.optional(),
    }));
    if (options.from && options.to && options.from >= options.to) {
      throw invalid('The end of the date filter must follow its start.');
    }
    const filters = search(options.q, ['room', 'topic']);
    if (options.offeringId) {
      await getOffering(db, options.offeringId, req.user);
      filters.offeringId = options.offeringId;
    } else if (req.user.role !== 'ADMIN') {
      filters.offeringId = { $in: await accessibleOfferingIds(db, req.user) };
    }
    if (options.from || options.to) {
      filters.startsAt = {};
      if (options.from) filters.startsAt.$gte = options.from;
      if (options.to) filters.startsAt.$lt = options.to;
    }
    res.json(await list(sessions, filters, options, { startsAt: 1 }));
  });
  router.get('/sessions/:id', async (req, res) => {
    res.json({ data: await getClassSession(db, pathId(req), req.user) });
  });
  async function assertNoSessionConflict(offering, startsAt, endsAt, excludeId) {
    const baseOverlap = {
      startsAt: { $lt: endsAt },
      endsAt: { $gt: startsAt },
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    };
    const roomRegex = new RegExp(`^${RegExp.escape(offering.room)}$`, 'i');
    const roomConflict = await sessions.findOne({ ...baseOverlap, room: roomRegex });
    if (roomConflict) {
      throw conflict(`Room "${offering.room}" is already booked during this time slot.`);
    }
    const facultyOfferingIds = await offerings.distinct('_id', { facultyId: offering.facultyId });
    if (facultyOfferingIds.length > 0) {
      const facultyConflict = await sessions.findOne({
        ...baseOverlap,
        offeringId: { $in: facultyOfferingIds },
      });
      if (facultyConflict) {
        throw conflict('The assigned faculty member already has an overlapping session.');
      }
    }
  }

  router.post('/sessions', admin, async (req, res) => {
    const input = body(req, z.strictObject({
      offeringId: id, startsAt: date, endsAt: date, room: text(80), topic: text(150).optional(),
    }));
    if (input.endsAt <= input.startsAt) throw invalid('A session must end after it starts.');
    const offering = await getOffering(db, input.offeringId, req.user);
    await assertNoSessionConflict({ ...offering, room: input.room }, input.startsAt, input.endsAt);
    res.status(201).json({ data: await insert(sessions, input, req.user) });
  });
  router.patch('/sessions/:id', admin, async (req, res) => {
    const sessionId = pathId(req);
    const existing = await get(sessions, { _id: sessionId }, 'Class session');
    const input = body(req, z.strictObject({
      startsAt: date.optional(),
      endsAt: date.optional(),
      room: text(80).optional(),
      topic: text(150).optional(),
    }));
    const nextStart = input.startsAt ?? existing.startsAt;
    const nextEnd = input.endsAt ?? existing.endsAt;
    const nextRoom = input.room ?? existing.room;
    if (nextEnd <= nextStart) throw invalid('A session must end after it starts.');
    const offering = await getOffering(db, existing.offeringId, req.user);
    await assertNoSessionConflict({ ...offering, room: nextRoom }, nextStart, nextEnd, sessionId);
    res.json({ data: await update(sessions, { _id: sessionId }, input, 'Class session') });
  });
  router.delete('/sessions/:id', admin, async (req, res) => {
    const sessionId = pathId(req);
    await get(sessions, { _id: sessionId }, 'Class session');
    const attendanceRef = await db.collection('attendance').findOne({ sessionId });
    if (attendanceRef) {
      throw conflict('Cannot delete a session that already has recorded attendance.');
    }
    const result = await sessions.deleteOne({ _id: sessionId });
    if (!result.deletedCount) throw notFound('Class session');
    res.status(204).end();
  });

  return router;
}
