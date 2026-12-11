import express from 'express';
import multer from 'multer';
import { getDb } from '../db/index.js';
import { getStorage } from '../storage/index.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB for PDFs or lecture videos
});

// Instructor uploads a lecture (PDF, Video file, or External Video Link)
router.post(
  '/course/:courseId',
  authenticate,
  requireRole('instructor'),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const db = getDb();
      const storage = getStorage();
      const course = await db.findCourseById(req.params.courseId);
      if (!course) {
        return res.status(404).json({ error: 'Course not found' });
      }
      if (course.instructorId !== req.user.id) {
        return res.status(403).json({ error: 'Only the course instructor can upload lectures' });
      }

      const { title, description = '', externalUrl = '' } = req.body || {};
      if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Lecture title is required' });
      }
      if (!req.file && !externalUrl.trim()) {
        return res
          .status(400)
          .json({ error: 'Please attach a PDF/video file or provide a video URL' });
      }

      let type = 'link';
      let fileMeta = {};

      if (req.file) {
        const isVideo =
          (req.file.mimetype || '').startsWith('video/') ||
          /\.(mp4|webm|mov|mkv)$/i.test(req.file.originalname);
        type = isVideo ? 'video' : 'pdf';
        fileMeta = await storage.uploadFile({
          buffer: req.file.buffer,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          folder: `courses/${course.id}/lectures`,
        });
      }

      const lecture = await db.createLecture({
        courseId: course.id,
        title: title.trim(),
        description: description.trim(),
        type,
        ...fileMeta,
        externalUrl: externalUrl.trim() || null,
        uploadedBy: req.user.id,
      });

      return res.status(201).json({ lecture });
    } catch (err) {
      next(err);
    }
  }
);

// Download or stream a lecture file (auto-marks completed for students)
router.get('/:lectureId/file', authenticate, async (req, res, next) => {
  try {
    const db = getDb();
    const storage = getStorage();
    const lecture = await db.findLectureById(req.params.lectureId);
    if (!lecture) {
      return res.status(404).json({ error: 'Lecture not found' });
    }

    const course = await db.findCourseById(lecture.courseId);
    if (!course) {
      return res.status(404).json({ error: 'Course not found' });
    }

    const isOwner = req.user.role === 'instructor' && course.instructorId === req.user.id;
    const isEnrolled = course.enrolledStudentIds.includes(req.user.id);
    if (!isOwner && !isEnrolled) {
      return res.status(403).json({ error: 'You do not have access to this lecture' });
    }

    if (req.user.role === 'student') {
      await db.markLectureCompleted({
        lectureId: lecture.id,
        courseId: course.id,
        studentId: req.user.id,
      });
    }

    if (!lecture.storageKey) {
      return res.status(404).json({ error: 'No uploaded file attached to this lecture' });
    }

    const inline = req.query.inline === '1' || req.query.inline === 'true';
    return storage.sendFileResponse(res, {
      storageKey: lecture.storageKey,
      fileName: lecture.fileName,
      mimeType: lecture.mimeType,
      inline,
    });
  } catch (err) {
    next(err);
  }
});

// Mark lecture completed (for external video links or manual tracking)
router.post('/:lectureId/complete', authenticate, requireRole('student'), async (req, res, next) => {
  try {
    const db = getDb();
    const lecture = await db.findLectureById(req.params.lectureId);
    if (!lecture) {
      return res.status(404).json({ error: 'Lecture not found' });
    }
    const course = await db.findCourseById(lecture.courseId);
    if (!course || !course.enrolledStudentIds.includes(req.user.id)) {
      return res.status(403).json({ error: 'You are not enrolled in this course' });
    }

    const progress = await db.markLectureCompleted({
      lectureId: lecture.id,
      courseId: course.id,
      studentId: req.user.id,
    });

    return res.json({ progress });
  } catch (err) {
    next(err);
  }
});

// Instructor deletes a lecture
router.delete('/:lectureId', authenticate, requireRole('instructor'), async (req, res, next) => {
  try {
    const db = getDb();
    const storage = getStorage();
    const lecture = await db.findLectureById(req.params.lectureId);
    if (!lecture) {
      return res.status(404).json({ error: 'Lecture not found' });
    }
    const course = await db.findCourseById(lecture.courseId);
    if (!course || course.instructorId !== req.user.id) {
      return res.status(403).json({ error: 'Only the course instructor can delete lectures' });
    }

    await db.deleteLecture(lecture.id);
    if (lecture.storageKey) {
      await storage.deleteFile(lecture.storageKey);
    }

    return res.json({ deleted: true, id: lecture.id });
  } catch (err) {
    next(err);
  }
});

export default router;
