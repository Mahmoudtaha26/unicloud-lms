import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';

const baseOpts = { versionKey: false };

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'instructor'], required: true },
    department: { type: String, default: '' },
    createdAt: { type: String, required: true },
  },
  baseOpts
);

const courseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    code: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    semester: { type: String, default: 'Fall 2026' },
    joinCode: { type: String, required: true, unique: true, index: true },
    instructorId: { type: String, required: true, index: true },
    enrolledStudentIds: { type: [String], default: [] },
    createdAt: { type: String, required: true },
  },
  baseOpts
);

const lectureSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    courseId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['pdf', 'video', 'link'], default: 'pdf' },
    fileName: { type: String, default: null },
    mimeType: { type: String, default: null },
    size: { type: Number, default: 0 },
    storageKey: { type: String, default: null },
    storageProvider: { type: String, default: null },
    externalUrl: { type: String, default: null },
    uploadedBy: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  baseOpts
);

const lectureProgressSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    lectureId: { type: String, required: true, index: true },
    courseId: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    completedAt: { type: String, required: true },
  },
  baseOpts
);

const assignmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    courseId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    deadline: { type: String, required: true },
    maxScore: { type: Number, default: 100 },
    createdBy: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  baseOpts
);

const submissionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    assignmentId: { type: String, required: true, index: true },
    courseId: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    notes: { type: String, default: '' },
    fileName: { type: String, default: null },
    mimeType: { type: String, default: null },
    size: { type: Number, default: 0 },
    storageKey: { type: String, default: null },
    storageProvider: { type: String, default: null },
    submittedAt: { type: String, required: true },
    isLate: { type: Boolean, default: false },
    grade: { type: Number, default: null },
    feedback: { type: String, default: '' },
    gradedAt: { type: String, default: null },
    gradedBy: { type: String, default: null },
  },
  baseOpts
);

const User = mongoose.models.User || mongoose.model('User', userSchema);
const Course = mongoose.models.Course || mongoose.model('Course', courseSchema);
const Lecture = mongoose.models.Lecture || mongoose.model('Lecture', lectureSchema);
const LectureProgress =
  mongoose.models.LectureProgress || mongoose.model('LectureProgress', lectureProgressSchema);
const Assignment = mongoose.models.Assignment || mongoose.model('Assignment', assignmentSchema);
const Submission = mongoose.models.Submission || mongoose.model('Submission', submissionSchema);

const clean = (doc) => {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  return obj;
};

export class MongoDbAdapter {
  constructor() {
    this.provider = 'mongodb';
  }

  async init() {
    if (!config.mongodbUri) {
      throw new Error('MONGODB_URI is required when DB_PROVIDER=mongodb');
    }
    if (mongoose.connection.readyState === 1) return;
    await mongoose.connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
  }

  async findUserByEmail(email) {
    return clean(await User.findOne({ email: email.trim().toLowerCase() }).lean());
  }

  async findUserById(id) {
    return clean(await User.findOne({ id }).lean());
  }

  async listUsersByRole(role) {
    return (await User.find({ role }).lean()).map(clean);
  }

  async listUsersByIds(ids) {
    return (await User.find({ id: { $in: ids } }).lean()).map(clean);
  }

  async countUsers() {
    return User.countDocuments();
  }

  async createUser(data) {
    const doc = await User.create({
      id: data.id || uuidv4(),
      name: data.name,
      email: data.email.trim().toLowerCase(),
      passwordHash: data.passwordHash,
      role: data.role,
      department: data.department || '',
      createdAt: data.createdAt || new Date().toISOString(),
    });
    return clean(doc);
  }

  async listCourses() {
    return (await Course.find().sort({ createdAt: -1 }).lean()).map(clean);
  }

  async findCourseById(id) {
    return clean(await Course.findOne({ id }).lean());
  }

  async findCourseByJoinCode(joinCode) {
    return clean(await Course.findOne({ joinCode: joinCode.trim().toUpperCase() }).lean());
  }

  async createCourse(data) {
    const doc = await Course.create({
      id: data.id || uuidv4(),
      code: data.code.trim().toUpperCase(),
      title: data.title.trim(),
      description: data.description || '',
      semester: data.semester || 'Fall 2026',
      joinCode: data.joinCode.toUpperCase(),
      instructorId: data.instructorId,
      enrolledStudentIds: data.enrolledStudentIds || [],
      createdAt: data.createdAt || new Date().toISOString(),
    });
    return clean(doc);
  }

  async enrollStudentInCourse(courseId, studentId) {
    const doc = await Course.findOneAndUpdate(
      { id: courseId },
      { $addToSet: { enrolledStudentIds: studentId } },
      { new: true }
    ).lean();
    return clean(doc);
  }

  async removeStudentFromCourse(courseId, studentId) {
    const doc = await Course.findOneAndUpdate(
      { id: courseId },
      { $pull: { enrolledStudentIds: studentId } },
      { new: true }
    ).lean();
    return clean(doc);
  }

  async listLecturesByCourse(courseId) {
    return (await Lecture.find({ courseId }).sort({ createdAt: 1 }).lean()).map(clean);
  }

  async listAllLectures() {
    return (await Lecture.find().lean()).map(clean);
  }

  async findLectureById(id) {
    return clean(await Lecture.findOne({ id }).lean());
  }

  async createLecture(data) {
    const doc = await Lecture.create({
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
    });
    return clean(doc);
  }

  async deleteLecture(id) {
    const doc = await Lecture.findOneAndDelete({ id }).lean();
    if (doc) {
      await LectureProgress.deleteMany({ lectureId: id });
    }
    return clean(doc);
  }

  async markLectureCompleted({ lectureId, courseId, studentId }) {
    const existing = await LectureProgress.findOne({ lectureId, studentId }).lean();
    if (existing) return clean(existing);
    const doc = await LectureProgress.create({
      id: uuidv4(),
      lectureId,
      courseId,
      studentId,
      completedAt: new Date().toISOString(),
    });
    return clean(doc);
  }

  async listLectureProgressByStudent(studentId, courseId = null) {
    const filter = courseId ? { studentId, courseId } : { studentId };
    return (await LectureProgress.find(filter).lean()).map(clean);
  }

  async listLectureProgressByCourse(courseId) {
    return (await LectureProgress.find({ courseId }).lean()).map(clean);
  }

  async listAssignmentsByCourse(courseId) {
    return (await Assignment.find({ courseId }).sort({ deadline: 1 }).lean()).map(clean);
  }

  async listAllAssignments() {
    return (await Assignment.find().lean()).map(clean);
  }

  async findAssignmentById(id) {
    return clean(await Assignment.findOne({ id }).lean());
  }

  async createAssignment(data) {
    const doc = await Assignment.create({
      id: data.id || uuidv4(),
      courseId: data.courseId,
      title: data.title.trim(),
      description: data.description || '',
      deadline: data.deadline,
      maxScore: Number(data.maxScore || 100),
      createdBy: data.createdBy,
      createdAt: data.createdAt || new Date().toISOString(),
    });
    return clean(doc);
  }

  async listSubmissionsByAssignment(assignmentId) {
    return (await Submission.find({ assignmentId }).sort({ submittedAt: -1 }).lean()).map(clean);
  }

  async listSubmissionsByCourse(courseId) {
    return (await Submission.find({ courseId }).lean()).map(clean);
  }

  async listSubmissionsByStudent(studentId) {
    return (await Submission.find({ studentId }).lean()).map(clean);
  }

  async listAllSubmissions() {
    return (await Submission.find().lean()).map(clean);
  }

  async findSubmissionById(id) {
    return clean(await Submission.findOne({ id }).lean());
  }

  async findSubmissionByAssignmentAndStudent(assignmentId, studentId) {
    return clean(await Submission.findOne({ assignmentId, studentId }).lean());
  }

  async upsertSubmission(data) {
    const existing = await Submission.findOne({
      assignmentId: data.assignmentId,
      studentId: data.studentId,
    });
    if (existing) {
      existing.notes = data.notes ?? existing.notes;
      existing.fileName = data.fileName ?? existing.fileName;
      existing.mimeType = data.mimeType ?? existing.mimeType;
      existing.size = data.size ?? existing.size;
      existing.storageKey = data.storageKey ?? existing.storageKey;
      existing.storageProvider = data.storageProvider ?? existing.storageProvider;
      existing.submittedAt = data.submittedAt || new Date().toISOString();
      existing.isLate = Boolean(data.isLate);
      await existing.save();
      return clean(existing);
    }

    const doc = await Submission.create({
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
    });
    return clean(doc);
  }

  async gradeSubmission(id, { grade, feedback, gradedBy }) {
    const doc = await Submission.findOneAndUpdate(
      { id },
      {
        grade: Number(grade),
        feedback: feedback || '',
        gradedAt: new Date().toISOString(),
        gradedBy,
      },
      { new: true }
    ).lean();
    return clean(doc);
  }
}
