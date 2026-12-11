import { v4 as uuidv4 } from 'uuid';
import { getFirebaseApp } from '../storage/firebaseStorage.js';

export class FirebaseDbAdapter {
  constructor() {
    this.provider = 'firebase';
    this.firestore = null;
  }

  async init() {
    const app = getFirebaseApp();
    this.firestore = app.firestore();
  }

  col(name) {
    return this.firestore.collection(name);
  }

  async findUserByEmail(email) {
    const snap = await this.col('users')
      .where('email', '==', email.trim().toLowerCase())
      .limit(1)
      .get();
    return snap.empty ? null : snap.docs[0].data();
  }

  async findUserById(id) {
    const doc = await this.col('users').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async listUsersByRole(role) {
    const snap = await this.col('users').where('role', '==', role).get();
    return snap.docs.map((d) => d.data());
  }

  async listUsersByIds(ids) {
    if (!ids.length) return [];
    const results = [];
    for (const id of ids) {
      const u = await this.findUserById(id);
      if (u) results.push(u);
    }
    return results;
  }

  async countUsers() {
    const snap = await this.col('users').count().get();
    return snap.data().count;
  }

  async createUser(data) {
    const user = {
      id: data.id || uuidv4(),
      name: data.name,
      email: data.email.trim().toLowerCase(),
      passwordHash: data.passwordHash,
      role: data.role,
      department: data.department || '',
      createdAt: data.createdAt || new Date().toISOString(),
    };
    await this.col('users').doc(user.id).set(user);
    return user;
  }

  async listCourses() {
    const snap = await this.col('courses').get();
    return snap.docs
      .map((d) => d.data())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findCourseById(id) {
    const doc = await this.col('courses').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async findCourseByJoinCode(joinCode) {
    const snap = await this.col('courses')
      .where('joinCode', '==', joinCode.trim().toUpperCase())
      .limit(1)
      .get();
    return snap.empty ? null : snap.docs[0].data();
  }

  async createCourse(data) {
    const course = {
      id: data.id || uuidv4(),
      code: data.code.trim().toUpperCase(),
      title: data.title.trim(),
      description: data.description || '',
      semester: data.semester || 'Fall 2026',
      joinCode: data.joinCode.toUpperCase(),
      instructorId: data.instructorId,
      enrolledStudentIds: data.enrolledStudentIds || [],
      createdAt: data.createdAt || new Date().toISOString(),
    };
    await this.col('courses').doc(course.id).set(course);
    return course;
  }

  async enrollStudentInCourse(courseId, studentId) {
    const course = await this.findCourseById(courseId);
    if (!course) return null;
    if (!course.enrolledStudentIds.includes(studentId)) {
      course.enrolledStudentIds.push(studentId);
      await this.col('courses').doc(courseId).update({
        enrolledStudentIds: course.enrolledStudentIds,
      });
    }
    return course;
  }

  async removeStudentFromCourse(courseId, studentId) {
    const course = await this.findCourseById(courseId);
    if (!course) return null;
    course.enrolledStudentIds = course.enrolledStudentIds.filter((id) => id !== studentId);
    await this.col('courses').doc(courseId).update({
      enrolledStudentIds: course.enrolledStudentIds,
    });
    return course;
  }

  async listLecturesByCourse(courseId) {
    const snap = await this.col('lectures').where('courseId', '==', courseId).get();
    return snap.docs
      .map((d) => d.data())
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async listAllLectures() {
    const snap = await this.col('lectures').get();
    return snap.docs.map((d) => d.data());
  }

  async findLectureById(id) {
    const doc = await this.col('lectures').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async createLecture(data) {
    const lecture = {
      id: data.id || uuidv4(),
      courseId: data.courseId,
      title: data.title.trim(),
      description: data.description || '',
      type: data.type || 'pdf',
      fileName: data.fileName || null,
      mimeType: data.mimeType || null,
      size: data.size || 0,
      storageKey: data.storageKey || null,
      storageProvider: data.storageProvider || null,
      externalUrl: data.externalUrl || null,
      uploadedBy: data.uploadedBy,
      createdAt: data.createdAt || new Date().toISOString(),
    };
    await this.col('lectures').doc(lecture.id).set(lecture);
    return lecture;
  }

  async deleteLecture(id) {
    const lecture = await this.findLectureById(id);
    if (!lecture) return null;
    await this.col('lectures').doc(id).delete();
    const progSnap = await this.col('lectureProgress').where('lectureId', '==', id).get();
    for (const doc of progSnap.docs) {
      await doc.ref.delete();
    }
    return lecture;
  }

  async markLectureCompleted({ lectureId, courseId, studentId }) {
    const key = `${lectureId}_${studentId}`;
    const existing = await this.col('lectureProgress').doc(key).get();
    if (existing.exists) return existing.data();
    const record = {
      id: key,
      lectureId,
      courseId,
      studentId,
      completedAt: new Date().toISOString(),
    };
    await this.col('lectureProgress').doc(key).set(record);
    return record;
  }

  async listLectureProgressByStudent(studentId, courseId = null) {
    const snap = await this.col('lectureProgress').where('studentId', '==', studentId).get();
    return snap.docs
      .map((d) => d.data())
      .filter((p) => !courseId || p.courseId === courseId);
  }

  async listLectureProgressByCourse(courseId) {
    const snap = await this.col('lectureProgress').where('courseId', '==', courseId).get();
    return snap.docs.map((d) => d.data());
  }

  async listAssignmentsByCourse(courseId) {
    const snap = await this.col('assignments').where('courseId', '==', courseId).get();
    return snap.docs
      .map((d) => d.data())
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }

  async listAllAssignments() {
    const snap = await this.col('assignments').get();
    return snap.docs.map((d) => d.data());
  }

  async findAssignmentById(id) {
    const doc = await this.col('assignments').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async createAssignment(data) {
    const assignment = {
      id: data.id || uuidv4(),
      courseId: data.courseId,
      title: data.title.trim(),
      description: data.description || '',
      deadline: data.deadline,
      maxScore: Number(data.maxScore || 100),
      createdBy: data.createdBy,
      createdAt: data.createdAt || new Date().toISOString(),
    };
    await this.col('assignments').doc(assignment.id).set(assignment);
    return assignment;
  }

  async listSubmissionsByAssignment(assignmentId) {
    const snap = await this.col('submissions').where('assignmentId', '==', assignmentId).get();
    return snap.docs
      .map((d) => d.data())
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }

  async listSubmissionsByCourse(courseId) {
    const snap = await this.col('submissions').where('courseId', '==', courseId).get();
    return snap.docs.map((d) => d.data());
  }

  async listSubmissionsByStudent(studentId) {
    const snap = await this.col('submissions').where('studentId', '==', studentId).get();
    return snap.docs.map((d) => d.data());
  }

  async listAllSubmissions() {
    const snap = await this.col('submissions').get();
    return snap.docs.map((d) => d.data());
  }

  async findSubmissionById(id) {
    const doc = await this.col('submissions').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async findSubmissionByAssignmentAndStudent(assignmentId, studentId) {
    const snap = await this.col('submissions')
      .where('assignmentId', '==', assignmentId)
      .where('studentId', '==', studentId)
      .limit(1)
      .get();
    return snap.empty ? null : snap.docs[0].data();
  }

  async upsertSubmission(data) {
    const existing = await this.findSubmissionByAssignmentAndStudent(
      data.assignmentId,
      data.studentId
    );
    if (existing) {
      const updated = {
        ...existing,
        notes: data.notes ?? existing.notes,
        fileName: data.fileName ?? existing.fileName,
        mimeType: data.mimeType ?? existing.mimeType,
        size: data.size ?? existing.size,
        storageKey: data.storageKey ?? existing.storageKey,
        storageProvider: data.storageProvider ?? existing.storageProvider,
        submittedAt: data.submittedAt || new Date().toISOString(),
        isLate: Boolean(data.isLate),
      };
      await this.col('submissions').doc(existing.id).set(updated);
      return updated;
    }

    const submission = {
      id: data.id || uuidv4(),
      assignmentId: data.assignmentId,
      courseId: data.courseId,
      studentId: data.studentId,
      notes: data.notes || '',
      fileName: data.fileName || null,
      mimeType: data.mimeType || null,
      size: data.size || 0,
      storageKey: data.storageKey || null,
      storageProvider: data.storageProvider || null,
      submittedAt: data.submittedAt || new Date().toISOString(),
      isLate: Boolean(data.isLate),
      grade: data.grade ?? null,
      feedback: data.feedback || '',
      gradedAt: data.gradedAt || null,
      gradedBy: data.gradedBy || null,
    };
    await this.col('submissions').doc(submission.id).set(submission);
    return submission;
  }

  async gradeSubmission(id, { grade, feedback, gradedBy }) {
    const existing = await this.findSubmissionById(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      grade: Number(grade),
      feedback: feedback || '',
      gradedAt: new Date().toISOString(),
      gradedBy,
    };
    await this.col('submissions').doc(id).set(updated);
    return updated;
  }
}
