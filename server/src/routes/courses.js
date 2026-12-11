import express from 'express';
import crypto from 'node:crypto';
import { getDb } from '../db/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

function generateJoinCode() {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export async function calculateCourseProgress(db, courseId, studentId) {
  const [lectures, progress, assignments, submissions] = await Promise.all([
    db.listLecturesByCourse(courseId),
    db.listLectureProgressByStudent(studentId, courseId),
    db.listAssignmentsByCourse(courseId),
    db.listSubmissionsByCourse(courseId),
  ]);

  const studentSubs = submissions.filter((s) => s.studentId === studentId);
  const completedLectures = new Set(progress.map((p) => p.lectureId)).size;
  const submittedAssignments = new Set(studentSubs.map((s) => s.assignmentId)).size;

  const totalItems = lectures.length + assignments.length;
  const completedItems = completedLectures + submittedAssignments;
  const progressPercent = totalItems === 0 ? 0 : Math.round((completedItems / totalItems) * 100);

  const gradedSubs = studentSubs.filter((s) => s.grade !== null && s.grade !== undefined);
  const averageGrade =
    gradedSubs.length > 0
      ? Math.round((gradedSubs.reduce((acc, s) => acc + Number(s.grade), 0) / gradedSubs.length) * 10) /
        10
      : null;

  return {
    totalLectures: lectures.length,
    completedLectures,
    totalAssignments: assignments.length,
    submittedAssignments,
    gradedAssignments: gradedSubs.length,
    progressPercent,
    averageGrade,
  };
}

// List courses for current user
router.get('/', authenticate, async (req, res, next) => {
  try {
    const db = getDb();
    const allCourses = await db.listCourses();
    const instructorIds = [...new Set(allCourses.map((c) => c.instructorId))];
    const instructors = await db.listUsersByIds(instructorIds);
    const instructorMap = Object.fromEntries(instructors.map((i) => [i.id, i]));

    const enriched = await Promise.all(
      allCourses.map(async (course) => {
        const [lectures, assignments] = await Promise.all([
          db.listLecturesByCourse(course.id),
          db.listAssignmentsByCourse(course.id),
        ]);
        const isEnrolled = course.enrolledStudentIds.includes(req.user.id);
        const isOwner = course.instructorId === req.user.id;
        let progress = null;
        if (req.user.role === 'student' && isEnrolled) {
          progress = await calculateCourseProgress(db, course.id, req.user.id);
        }

        return {
          ...course,
          instructorName: instructorMap[course.instructorId]?.name || 'Instructor',
          instructorEmail: instructorMap[course.instructorId]?.email || '',
          studentCount: course.enrolledStudentIds.length,
          lectureCount: lectures.length,
          assignmentCount: assignments.length,
          isEnrolled,
          isOwner,
          progress,
        };
      })
    );

    if (req.user.role === 'instructor') {
      return res.json({
        courses: enriched.filter((c) => c.isOwner),
        allCourses: enriched,
      });
    }

    return res.json({
      courses: enriched.filter((c) => c.isEnrolled),
      availableCourses: enriched.filter((c) => !c.isEnrolled),
    });
  } catch (err) {
    next(err);
  }
});

// Instructor creates a course
router.post('/', authenticate, requireRole('instructor'), async (req, res, next) => {
  try {
    const { code, title, description = '', semester = 'Fall 2026' } = req.body || {};
    if (!code || !title) {
      return res.status(400).json({ error: 'Course code and title are required' });
    }

    const db = getDb();
    let joinCode = generateJoinCode();
    while (await db.findCourseByJoinCode(joinCode)) {
      joinCode = generateJoinCode();
    }

    const course = await db.createCourse({
      code,
      title,
      description,
      semester,
      joinCode,
      instructorId: req.user.id,
      enrolledStudentIds: [],
    });

    return res.status(201).json({ course });
  } catch (err) {
    next(err);
  }
});

// Student joins a course via Join Code or courseId
router.post('/join', authenticate, requireRole('student'), async (req, res, next) => {
  try {
    const { joinCode, courseId } = req.body || {};
    const db = getDb();

    let course = null;
    if (joinCode) {
      course = await db.findCourseByJoinCode(joinCode);
    } else if (courseId) {
      course = await db.findCourseById(courseId);
    }

    if (!course) {
      return res.status(404).json({ error: 'Course not found. Check the join code and try again.' });
    }

    const updated = await db.enrollStudentInCourse(course.id, req.user.id);
    return res.json({ course: updated, message: `Enrolled in ${updated.code}: ${updated.title}` });
  } catch (err) {
    next(err);
  }
});

// Get course details (lectures, assignments, roster, progress)
router.get('/:courseId', authenticate, async (req, res, next) => {
  try {
    const db = getDb();
    const course = await db.findCourseById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const isOwner = req.user.role === 'instructor' && course.instructorId === req.user.id;
    const isEnrolled = course.enrolledStudentIds.includes(req.user.id);

    if (!isOwner && !isEnrolled) {
      return res.status(403).json({ error: 'You do not have access to this course' });
    }

    const [instructor, students, lectures, assignments, allSubs] = await Promise.all([
      db.findUserById(course.instructorId),
      db.listUsersByIds(course.enrolledStudentIds),
      db.listLecturesByCourse(course.id),
      db.listAssignmentsByCourse(course.id),
      db.listSubmissionsByCourse(course.id),
    ]);

    let completedLectureIds = new Set();
    let progress = null;
    if (req.user.role === 'student') {
      const prog = await db.listLectureProgressByStudent(req.user.id, course.id);
      completedLectureIds = new Set(prog.map((p) => p.lectureId));
      progress = await calculateCourseProgress(db, course.id, req.user.id);
    }

    const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));

    const enrichedLectures = lectures.map((lec) => ({
      ...lec,
      completed: completedLectureIds.has(lec.id),
    }));

    const enrichedAssignments = assignments.map((assign) => {
      const subs = allSubs.filter((s) => s.assignmentId === assign.id);
      if (req.user.role === 'student') {
        const mySubmission = subs.find((s) => s.studentId === req.user.id) || null;
        return {
          ...assign,
          mySubmission,
        };
      }
      return {
        ...assign,
        submissionCount: subs.length,
        gradedCount: subs.filter((s) => s.grade !== null && s.grade !== undefined).length,
        submissions: subs.map((s) => ({
          ...s,
          studentName: studentMap[s.studentId]?.name || 'Student',
          studentEmail: studentMap[s.studentId]?.email || '',
        })),
      };
    });

    const roster = await Promise.all(
      students
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(async (student) => {
          const studentProgress = isOwner
            ? await calculateCourseProgress(db, course.id, student.id)
            : null;
          return {
            id: student.id,
            name: student.name,
            email: student.email,
            department: student.department || '',
            progress: studentProgress,
          };
        })
    );

    return res.json({
      course: {
        ...course,
        instructorName: instructor?.name || 'Instructor',
        instructorEmail: instructor?.email || '',
        studentCount: course.enrolledStudentIds.length,
      },
      lectures: enrichedLectures,
      assignments: enrichedAssignments,
      roster,
      progress,
    });
  } catch (err) {
    next(err);
  }
});

// Instructor enrolls a student by studentId or email
router.post('/:courseId/enroll', authenticate, requireRole('instructor'), async (req, res, next) => {
  try {
    const db = getDb();
    const course = await db.findCourseById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }
    if (course.instructorId !== req.user.id) {
      return res.status(403).json({ error: 'Only the course instructor can enroll students' });
    }

    const { studentId, email } = req.body || {};
    let student = null;
    if (studentId) {
      student = await db.findUserById(studentId);
    } else if (email) {
      student = await db.findUserByEmail(email);
    }

    if (!student || student.role !== 'student') {
      return res.status(404).json({ error: 'Student account not found' });
    }

    const updated = await db.enrollStudentInCourse(course.id, student.id);
    return res.json({
      course: updated,
      enrolledStudent: { id: student.id, name: student.name, email: student.email },
    });
  } catch (err) {
    next(err);
  }
});

// Instructor removes a student from a course
router.delete(
  '/:courseId/enroll/:studentId',
  authenticate,
  requireRole('instructor'),
  async (req, res, next) => {
    try {
      const db = getDb();
      const course = await db.findCourseById(req.params.courseId);
      if (!course) {
        return res.status(404).json({ error: 'Course not found' });
      }
      if (course.instructorId !== req.user.id) {
        return res.status(403).json({ error: 'Only the course instructor can manage enrollment' });
      }

      const updated = await db.removeStudentFromCourse(course.id, req.params.studentId);
      return res.json({ course: updated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
