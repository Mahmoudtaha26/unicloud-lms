import express from 'express';
import { config } from '../config.js';
import { getDb } from '../db/index.js';
import { authenticate } from '../middleware/auth.js';
import { calculateCourseProgress } from './courses.js';

const router = express.Router();

function toLetterGrade(score, maxScore = 100) {
  if (score === null || score === undefined) return '—';
  const pct = (Number(score) / Number(maxScore || 100)) * 100;
  if (pct >= 90) return 'A';
  if (pct >= 80) return 'B';
  if (pct >= 70) return 'C';
  if (pct >= 60) return 'D';
  return 'F';
}

router.get('/status', (req, res) => {
  res.json({
    status: 'online',
    dbProvider: config.dbProvider,
    storageProvider: config.storageProvider,
    environment: config.nodeEnv,
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const db = getDb();
    const allCourses = await db.listCourses();

    if (req.user.role === 'student') {
      const enrolledCourses = allCourses.filter((c) => c.enrolledStudentIds.includes(req.user.id));
      const [allAssignments, mySubmissions, myProgress] = await Promise.all([
        db.listAllAssignments(),
        db.listSubmissionsByStudent(req.user.id),
        db.listLectureProgressByStudent(req.user.id),
      ]);

      const courseMap = Object.fromEntries(enrolledCourses.map((c) => [c.id, c]));
      const subByAssign = Object.fromEntries(mySubmissions.map((s) => [s.assignmentId, s]));

      const courseSummaries = await Promise.all(
        enrolledCourses.map(async (course) => {
          const prog = await calculateCourseProgress(db, course.id, req.user.id);
          return {
            id: course.id,
            code: course.code,
            title: course.title,
            semester: course.semester,
            ...prog,
          };
        })
      );

      const totalLectures = courseSummaries.reduce((a, c) => a + c.totalLectures, 0);
      const completedLectures = courseSummaries.reduce((a, c) => a + c.completedLectures, 0);
      const totalAssignments = courseSummaries.reduce((a, c) => a + c.totalAssignments, 0);
      const submittedAssignments = courseSummaries.reduce((a, c) => a + c.submittedAssignments, 0);
      const totalItems = totalLectures + totalAssignments;
      const overallProgress =
        totalItems === 0 ? 0 : Math.round(((completedLectures + submittedAssignments) / totalItems) * 100);

      const gradedSubs = mySubmissions.filter((s) => s.grade !== null && s.grade !== undefined);
      const averageGrade =
        gradedSubs.length > 0
          ? Math.round((gradedSubs.reduce((a, s) => a + Number(s.grade), 0) / gradedSubs.length) * 10) /
            10
          : null;

      const upcomingDeadlines = allAssignments
        .filter((a) => courseMap[a.courseId])
        .map((a) => ({
          ...a,
          courseCode: courseMap[a.courseId].code,
          courseTitle: courseMap[a.courseId].title,
          submission: subByAssign[a.id] || null,
        }))
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 6);

      const assignmentMap = Object.fromEntries(allAssignments.map((a) => [a.id, a]));
      const recentGrades = gradedSubs
        .sort((a, b) => (b.gradedAt || '').localeCompare(a.gradedAt || ''))
        .slice(0, 5)
        .map((s) => ({
          ...s,
          assignmentTitle: assignmentMap[s.assignmentId]?.title || 'Assignment',
          maxScore: assignmentMap[s.assignmentId]?.maxScore || 100,
          letterGrade: toLetterGrade(s.grade, assignmentMap[s.assignmentId]?.maxScore || 100),
          courseCode: courseMap[s.courseId]?.code || '',
          courseTitle: courseMap[s.courseId]?.title || '',
        }));

      return res.json({
        role: 'student',
        stats: {
          enrolledCourses: enrolledCourses.length,
          completedLectures,
          totalLectures,
          submittedAssignments,
          totalAssignments,
          overallProgress,
          averageGrade,
          letterGrade: toLetterGrade(averageGrade, 100),
          lectureCompletionsCount: myProgress.length,
        },
        courseSummaries,
        upcomingDeadlines,
        recentGrades,
      });
    }

    // Instructor dashboard
    const myCourses = allCourses.filter((c) => c.instructorId === req.user.id);
    const myCourseIds = new Set(myCourses.map((c) => c.id));
    const [allLectures, allAssignments, allSubmissions, allStudents] = await Promise.all([
      db.listAllLectures(),
      db.listAllAssignments(),
      db.listAllSubmissions(),
      db.listUsersByRole('student'),
    ]);

    const myLectures = allLectures.filter((l) => myCourseIds.has(l.courseId));
    const myAssignments = allAssignments.filter((a) => myCourseIds.has(a.courseId));
    const mySubmissions = allSubmissions.filter((s) => myCourseIds.has(s.courseId));

    const uniqueStudents = new Set(myCourses.flatMap((c) => c.enrolledStudentIds));
    const pendingSubmissions = mySubmissions.filter((s) => s.grade === null || s.grade === undefined);
    const gradedSubmissions = mySubmissions.filter((s) => s.grade !== null && s.grade !== undefined);
    const averageClassGrade =
      gradedSubmissions.length > 0
        ? Math.round(
            (gradedSubmissions.reduce((a, s) => a + Number(s.grade), 0) / gradedSubmissions.length) *
              10
          ) / 10
        : null;

    const courseMap = Object.fromEntries(myCourses.map((c) => [c.id, c]));
    const assignmentMap = Object.fromEntries(myAssignments.map((a) => [a.id, a]));
    const studentMap = Object.fromEntries(allStudents.map((s) => [s.id, s]));

    const pendingQueue = pendingSubmissions
      .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
      .map((s) => ({
        ...s,
        studentName: studentMap[s.studentId]?.name || 'Student',
        studentEmail: studentMap[s.studentId]?.email || '',
        courseCode: courseMap[s.courseId]?.code || '',
        courseTitle: courseMap[s.courseId]?.title || '',
        assignmentTitle: assignmentMap[s.assignmentId]?.title || 'Assignment',
        maxScore: assignmentMap[s.assignmentId]?.maxScore || 100,
      }));

    const courseSummaries = myCourses.map((course) => {
      const lecCount = myLectures.filter((l) => l.courseId === course.id).length;
      const assignCount = myAssignments.filter((a) => a.courseId === course.id).length;
      const subCount = mySubmissions.filter((s) => s.courseId === course.id).length;
      const pendingCount = pendingSubmissions.filter((s) => s.courseId === course.id).length;
      return {
        id: course.id,
        code: course.code,
        title: course.title,
        semester: course.semester,
        joinCode: course.joinCode,
        studentCount: course.enrolledStudentIds.length,
        lectureCount: lecCount,
        assignmentCount: assignCount,
        submissionCount: subCount,
        pendingCount,
      };
    });

    return res.json({
      role: 'instructor',
      stats: {
        totalCourses: myCourses.length,
        totalStudents: uniqueStudents.size,
        totalLectures: myLectures.length,
        totalAssignments: myAssignments.length,
        pendingGrades: pendingSubmissions.length,
        totalSubmissions: mySubmissions.length,
        averageClassGrade,
      },
      courseSummaries,
      pendingQueue,
    });
  } catch (err) {
    next(err);
  }
});

// Dedicated Grades & Progress endpoint
router.get('/grades', authenticate, async (req, res, next) => {
  try {
    const db = getDb();
    const [allCourses, allAssignments, allSubmissions, allStudents] = await Promise.all([
      db.listCourses(),
      db.listAllAssignments(),
      db.listAllSubmissions(),
      db.listUsersByRole('student'),
    ]);

    const courseMap = Object.fromEntries(allCourses.map((c) => [c.id, c]));
    const assignmentMap = Object.fromEntries(allAssignments.map((a) => [a.id, a]));
    const studentMap = Object.fromEntries(allStudents.map((s) => [s.id, s]));

    if (req.user.role === 'student') {
      const enrolled = allCourses.filter((c) => c.enrolledStudentIds.includes(req.user.id));
      const enrolledIds = new Set(enrolled.map((c) => c.id));
      const mySubs = allSubmissions.filter((s) => s.studentId === req.user.id);
      const subByAssign = Object.fromEntries(mySubs.map((s) => [s.assignmentId, s]));

      const items = allAssignments
        .filter((a) => enrolledIds.has(a.courseId))
        .map((a) => {
          const sub = subByAssign[a.id] || null;
          return {
            assignmentId: a.id,
            assignmentTitle: a.title,
            deadline: a.deadline,
            maxScore: a.maxScore,
            courseId: a.courseId,
            courseCode: courseMap[a.courseId]?.code || '',
            courseTitle: courseMap[a.courseId]?.title || '',
            submissionId: sub?.id || null,
            fileName: sub?.fileName || null,
            submittedAt: sub?.submittedAt || null,
            isLate: sub?.isLate || false,
            grade: sub?.grade ?? null,
            letterGrade: toLetterGrade(sub?.grade, a.maxScore),
            feedback: sub?.feedback || '',
            status: !sub
              ? new Date() > new Date(a.deadline)
                ? 'missing'
                : 'pending'
              : sub.grade !== null && sub.grade !== undefined
              ? 'graded'
              : 'submitted',
          };
        })
        .sort((a, b) => a.deadline.localeCompare(b.deadline));

      const courseProgress = await Promise.all(
        enrolled.map(async (c) => ({
          courseId: c.id,
          code: c.code,
          title: c.title,
          ...(await calculateCourseProgress(db, c.id, req.user.id)),
        }))
      );

      return res.json({ role: 'student', items, courseProgress });
    }

    // Instructor gradebook
    const myCourses = allCourses.filter((c) => c.instructorId === req.user.id);
    const myCourseIds = new Set(myCourses.map((c) => c.id));
    const items = allSubmissions
      .filter((s) => myCourseIds.has(s.courseId))
      .map((s) => {
        const assign = assignmentMap[s.assignmentId];
        return {
          ...s,
          studentName: studentMap[s.studentId]?.name || 'Student',
          studentEmail: studentMap[s.studentId]?.email || '',
          courseCode: courseMap[s.courseId]?.code || '',
          courseTitle: courseMap[s.courseId]?.title || '',
          assignmentTitle: assign?.title || 'Assignment',
          maxScore: assign?.maxScore || 100,
          letterGrade: toLetterGrade(s.grade, assign?.maxScore || 100),
        };
      })
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

    return res.json({ role: 'instructor', items });
  } catch (err) {
    next(err);
  }
});

export default router;
