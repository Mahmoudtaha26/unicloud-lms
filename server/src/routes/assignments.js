import express from 'express';
import multer from 'multer';
import { getDb } from '../db/index.js';
import { getStorage } from '../storage/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB for student submissions
});

// Instructor creates an assignment
router.post('/course/:courseId', authenticate, requireRole('instructor'), async (req, res, next) => {
  try {
    const db = getDb();
    const course = await db.findCourseById(req.params.courseId);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }
    if (course.instructorId !== req.user.id) {
      return res.status(403).json({ error: 'Only the course instructor can create assignments' });
    }

    const { title, description = '', deadline, maxScore = 100 } = req.body || {};
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Assignment title is required' });
    }
    if (!deadline || Number.isNaN(Date.parse(deadline))) {
      return res.status(400).json({ error: 'A valid deadline date/time is required' });
    }

    const assignment = await db.createAssignment({
      courseId: course.id,
      title: title.trim(),
      description: description.trim(),
      deadline: new Date(deadline).toISOString(),
      maxScore: Number(maxScore) || 100,
      createdBy: req.user.id,
    });

    return res.status(201).json({ assignment });
  } catch (err) {
    next(err);
  }
});

// Student uploads assignment solution
router.post(
  '/:assignmentId/submit',
  authenticate,
  requireRole('student'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const db = getDb();
      const storage = getStorage();
      const assignment = await db.findAssignmentById(req.params.assignmentId);
      if (!assignment) {
        return res.status(404).json({ error: 'Assignment not found' });
      }

      const course = await db.findCourseById(assignment.courseId);
      if (!course || !course.enrolledStudentIds.includes(req.user.id)) {
        return res.status(403).json({ error: 'You are not enrolled in this course' });
      }

      const existing = await db.findSubmissionByAssignmentAndStudent(assignment.id, req.user.id);
      if (existing && existing.grade !== null && existing.grade !== undefined) {
        return res
          .status(400)
          .json({ error: 'This assignment has already been graded and cannot be resubmitted' });
      }

      const notes = (req.body?.notes || '').trim();
      if (!req.file && !notes) {
        return res
          .status(400)
          .json({ error: 'Please upload a solution file or include submission notes' });
      }

      let fileMeta = {};
      if (req.file) {
        if (existing?.storageKey) {
          await storage.deleteFile(existing.storageKey);
        }
        fileMeta = await storage.uploadFile({
          buffer: req.file.buffer,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          folder: `courses/${course.id}/submissions`,
        });
      }

      const submittedAt = new Date().toISOString();
      const isLate = new Date(submittedAt).getTime() > new Date(assignment.deadline).getTime();

      const submission = await db.upsertSubmission({
        assignmentId: assignment.id,
        courseId: course.id,
        studentId: req.user.id,
        notes,
        ...fileMeta,
        submittedAt,
        isLate,
      });

      return res.status(201).json({ submission });
    } catch (err) {
      next(err);
    }
  }
);

// Instructor lists all submissions for an assignment
router.get(
  '/:assignmentId/submissions',
  authenticate,
  requireRole('instructor'),
  async (req, res, next) => {
    try {
      const db = getDb();
      const assignment = await db.findAssignmentById(req.params.assignmentId);
      if (!assignment) {
        return res.status(404).json({ error: 'Assignment not found' });
      }
      const course = await db.findCourseById(assignment.courseId);
      if (!course || course.instructorId !== req.user.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const [students, submissions] = await Promise.all([
        db.listUsersByIds(course.enrolledStudentIds),
        db.listSubmissionsByAssignment(assignment.id),
      ]);
      const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));

      const enriched = submissions.map((s) => ({
        ...s,
        studentName: studentMap[s.studentId]?.name || 'Student',
        studentEmail: studentMap[s.studentId]?.email || '',
      }));

      return res.json({ assignment, submissions: enriched });
    } catch (err) {
      next(err);
    }
  }
);

// Download a submitted solution file
router.get('/submissions/:submissionId/file', authenticate, async (req, res, next) => {
  try {
    const db = getDb();
    const storage = getStorage();
    const submission = await db.findSubmissionById(req.params.submissionId);
    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    const course = await db.findCourseById(submission.courseId);
    const isInstructorOwner =
      req.user.role === 'instructor' && course?.instructorId === req.user.id;
    const isSubmittingStudent = submission.studentId === req.user.id;

    if (!isInstructorOwner && !isSubmittingStudent) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!submission.storageKey) {
      return res.status(404).json({ error: 'No file attached to this submission' });
    }

    const inline = req.query.inline === '1' || req.query.inline === 'true';
    return storage.sendFileResponse(res, {
      storageKey: submission.storageKey,
      fileName: submission.fileName,
      mimeType: submission.mimeType,
      inline,
    });
  } catch (err) {
    next(err);
  }
});

// Instructor grades a submission out of maxScore (default 100)
router.put(
  '/submissions/:submissionId/grade',
  authenticate,
  requireRole('instructor'),
  async (req, res, next) => {
    try {
      const db = getDb();
      const submission = await db.findSubmissionById(req.params.submissionId);
      if (!submission) {
        return res.status(404).json({ error: 'Submission not found' });
      }

      const [course, assignment] = await Promise.all([
        db.findCourseById(submission.courseId),
        db.findAssignmentById(submission.assignmentId),
      ]);

      if (!course || course.instructorId !== req.user.id) {
        return res.status(403).json({ error: 'Only the course instructor can grade submissions' });
      }

      const maxScore = assignment?.maxScore || 100;
      const numericGrade = Number(req.body?.grade);
      if (Number.isNaN(numericGrade) || numericGrade < 0 || numericGrade > maxScore) {
        return res.status(400).json({ error: `Grade must be a number between 0 and ${maxScore}` });
      }

      const updated = await db.gradeSubmission(submission.id, {
        grade: numericGrade,
        feedback: (req.body?.feedback || '').trim(),
        gradedBy: req.user.id,
      });

      return res.json({ submission: updated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
