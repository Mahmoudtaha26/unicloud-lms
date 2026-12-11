import fs from 'node:fs/promises';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';

const EMPTY_STATE = () => ({
  users: [],
  courses: [],
  lectures: [],
  lectureProgress: [],
  assignments: [],
  submissions: [],
});

export class LocalDbAdapter {
  constructor() {
    this.provider = 'local';
    this.filePath = path.join(config.dataDir, 'db.json');
    this.state = EMPTY_STATE();
    this.writeQueue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(config.dataDir, { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      this.state = { ...EMPTY_STATE(), ...parsed };
    } catch {
      this.state = EMPTY_STATE();
      await this.persist();
    }
  }

  async persist() {
    const payload = JSON.stringify(this.state, null, 2);
    this.writeQueue = this.writeQueue.then(async () => {
      const tmpPath = `${this.filePath}.tmp`;
      await fs.writeFile(tmpPath, payload, 'utf8');
      await fs.rename(tmpPath, this.filePath);
    });
    return this.writeQueue;
  }

  // ---- Users ----
  async findUserByEmail(email) {
    const norm = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === norm) || null;
  }

  async findUserById(id) {
    return this.state.users.find((u) => u.id === id) || null;
  }

  async listUsersByRole(role) {
    return this.state.users.filter((u) => u.role === role);
  }

  async listUsersByIds(ids) {
    const set = new Set(ids);
    return this.state.users.filter((u) => set.has(u.id));
  }

  async countUsers() {
    return this.state.users.length;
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
    this.state.users.push(user);
    await this.persist();
    return user;
  }

  // ---- Courses ----
  async listCourses() {
    return [...this.state.courses].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async findCourseById(id) {
    return this.state.courses.find((c) => c.id === id) || null;
  }

  async findCourseByJoinCode(joinCode) {
    const norm = joinCode.trim().toUpperCase();
    return this.state.courses.find((c) => c.joinCode.toUpperCase() === norm) || null;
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
    this.state.courses.push(course);
    await this.persist();
    return course;
  }

  async enrollStudentInCourse(courseId, studentId) {
    const course = this.state.courses.find((c) => c.id === courseId);
    if (!course) return null;
    if (!course.enrolledStudentIds.includes(studentId)) {
      course.enrolledStudentIds.push(studentId);
      await this.persist();
    }
    return course;
  }

  async removeStudentFromCourse(courseId, studentId) {
    const course = this.state.courses.find((c) => c.id === courseId);
    if (!course) return null;
    course.enrolledStudentIds = course.enrolledStudentIds.filter((id) => id !== studentId);
    await this.persist();
    return course;
  }

  // ---- Lectures ----
  async listLecturesByCourse(courseId) {
    return this.state.lectures
      .filter((l) => l.courseId === courseId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async listAllLectures() {
    return [...this.state.lectures];
  }

  async findLectureById(id) {
    return this.state.lectures.find((l) => l.id === id) || null;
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
    this.state.lectures.push(lecture);
    await this.persist();
    return lecture;
  }

  async deleteLecture(id) {
    const idx = this.state.lectures.findIndex((l) => l.id === id);
    if (idx === -1) return null;
    const [removed] = this.state.lectures.splice(idx, 1);
    this.state.lectureProgress = this.state.lectureProgress.filter((p) => p.lectureId !== id);
    await this.persist();
    return removed;
  }

  // ---- Lecture Progress ----
  async markLectureCompleted({ lectureId, courseId, studentId }) {
    const existing = this.state.lectureProgress.find(
      (p) => p.lectureId === lectureId && p.studentId === studentId
    );
    if (existing) return existing;
    const record = {
      id: uuidv4(),
      lectureId,
      courseId,
      studentId,
      completedAt: new Date().toISOString(),
    };
    this.state.lectureProgress.push(record);
    await this.persist();
    return record;
  }

  async listLectureProgressByStudent(studentId, courseId = null) {
    return this.state.lectureProgress.filter(
      (p) => p.studentId === studentId && (!courseId || p.courseId === courseId)
    );
  }

  async listLectureProgressByCourse(courseId) {
    return this.state.lectureProgress.filter((p) => p.courseId === courseId);
  }

  // ---- Assignments ----
  async listAssignmentsByCourse(courseId) {
    return this.state.assignments
      .filter((a) => a.courseId === courseId)
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }

  async listAllAssignments() {
    return [...this.state.assignments];
  }

  async findAssignmentById(id) {
    return this.state.assignments.find((a) => a.id === id) || null;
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
    this.state.assignments.push(assignment);
    await this.persist();
    return assignment;
  }

  // ---- Submissions ----
  async listSubmissionsByAssignment(assignmentId) {
    return this.state.submissions
      .filter((s) => s.assignmentId === assignmentId)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }

  async listSubmissionsByCourse(courseId) {
    return this.state.submissions.filter((s) => s.courseId === courseId);
  }

  async listSubmissionsByStudent(studentId) {
    return this.state.submissions.filter((s) => s.studentId === studentId);
  }

  async listAllSubmissions() {
    return [...this.state.submissions];
  }

  async findSubmissionById(id) {
    return this.state.submissions.find((s) => s.id === id) || null;
  }

  async findSubmissionByAssignmentAndStudent(assignmentId, studentId) {
    return (
      this.state.submissions.find(
        (s) => s.assignmentId === assignmentId && s.studentId === studentId
      ) || null
    );
  }

  async upsertSubmission(data) {
    const existing = this.state.submissions.find(
      (s) => s.assignmentId === data.assignmentId && s.studentId === data.studentId
    );
    if (existing) {
      existing.notes = data.notes ?? existing.notes;
      existing.fileName = data.fileName ?? existing.fileName;
      existing.mimeType = data.mimeType ?? existing.mimeType;
      existing.size = data.size ?? existing.size;
      existing.storageKey = data.storageKey ?? existing.storageKey;
      existing.storageProvider = data.storageProvider ?? existing.storageProvider;
      existing.submittedAt = data.submittedAt || new Date().toISOString();
      existing.isLate = Boolean(data.isLate);
      await this.persist();
      return existing;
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
    this.state.submissions.push(submission);
    await this.persist();
    return submission;
  }

  async gradeSubmission(id, { grade, feedback, gradedBy }) {
    const sub = this.state.submissions.find((s) => s.id === id);
    if (!sub) return null;
    sub.grade = Number(grade);
    sub.feedback = feedback || '';
    sub.gradedAt = new Date().toISOString();
    sub.gradedBy = gradedBy;
    await this.persist();
    return sub;
  }
}
