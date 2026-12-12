import bcrypt from 'bcryptjs';
import { getDb } from './index.js';
import { getStorage } from '../storage/index.js';

// Generates a real, minimal, standards-compliant PDF buffer with readable text
function createSamplePdfBuffer(title, lines) {
  const esc = (str) =>
    String(str)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const textOps = [
    'BT',
    '/F1 18 Tf',
    '50 750 Td',
    `(${esc(title)}) Tj`,
    '/F1 12 Tf',
    '0 -28 Td',
    ...lines.flatMap((line) => [`(${esc(line)}) Tj`, '0 -18 Td']),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(textOps, 'utf8')} >> stream\n${textOps}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export async function seedDemoData() {
  const db = getDb();
  const storage = getStorage();

  const existingUsers = await db.countUsers();
  if (existingUsers > 0) return;

  try {
    await runSeed(db, storage);
  } catch (err) {
    // Ignore duplicate-key race when multiple serverless instances cold-start simultaneously
    if (err?.code === 11000) {
      console.log('[Seed] Concurrent seed detected; skipping.');
      return;
    }
    throw err;
  }
}

async function runSeed(db, storage) {

  const instructorHash = await bcrypt.hash('instructor123', 10);
  const studentHash = await bcrypt.hash('student123', 10);

  const instructor = await db.createUser({
    name: 'Dr. Omar Hassan',
    email: 'instructor@unicloud.edu',
    passwordHash: instructorHash,
    role: 'instructor',
    department: 'Computer Science',
  });

  const student1 = await db.createUser({
    name: 'Ali Mahmoud',
    email: 'student@unicloud.edu',
    passwordHash: studentHash,
    role: 'student',
    department: 'Computer Science',
  });

  const student2 = await db.createUser({
    name: 'Sara Khaled',
    email: 'sara@unicloud.edu',
    passwordHash: studentHash,
    role: 'student',
    department: 'Software Engineering',
  });

  const course1 = await db.createCourse({
    code: 'CS-301',
    title: 'Cloud Computing & Distributed Systems',
    description:
      'Design scalable cloud applications using object storage, managed databases, containers, and auto-scaling architectures.',
    semester: 'Fall 2026',
    joinCode: 'CLD301',
    instructorId: instructor.id,
    enrolledStudentIds: [student1.id, student2.id],
  });

  const course2 = await db.createCourse({
    code: 'SE-204',
    title: 'Full-Stack Web Engineering',
    description:
      'Build responsive React frontends, RESTful Node.js APIs, authentication, and automated cloud deployments.',
    semester: 'Fall 2026',
    joinCode: 'WEB204',
    instructorId: instructor.id,
    enrolledStudentIds: [student1.id],
  });

  // Upload two real sample PDF lectures so downloads work immediately
  const pdf1 = createSamplePdfBuffer('CS-301 Lecture 1: Cloud Architecture Fundamentals', [
    'Instructor: Dr. Omar Hassan | UniCloud LMS',
    '----------------------------------------------------------------',
    '1. Why Cloud Instead of Single-Machine University Servers?',
    '   - Anywhere access from mobile phones and laptops.',
    '   - Single lecture upload reaches all enrolled students instantly.',
    '   - Automated backups & durable object storage (AWS S3 / Firebase).',
    '   - Elastic scaling from 10 to 10,000+ concurrent students.',
    '',
    '2. Core LMS Request Flow:',
    '   Instructor Upload -> Cloud Storage -> Student Download ->',
    '   Assignment Submission -> Instructor Grading -> Progress Dashboard',
  ]);

  const storedPdf1 = await storage.uploadFile({
    buffer: pdf1,
    originalName: 'Lecture-01-Cloud-Architecture.pdf',
    mimeType: 'application/pdf',
    folder: `courses/${course1.id}/lectures`,
  });

  const lecture1 = await db.createLecture({
    courseId: course1.id,
    title: 'Lecture 1: Cloud Architecture & Scalability',
    description: 'Overview of cloud storage, stateless APIs, and horizontal scaling.',
    type: 'pdf',
    ...storedPdf1,
    uploadedBy: instructor.id,
  });

  const pdf2 = createSamplePdfBuffer('CS-301 Lecture 2: Cloud Storage & Databases', [
    'Instructor: Dr. Omar Hassan | UniCloud LMS',
    '----------------------------------------------------------------',
    '1. Object Storage (AWS S3 / Firebase Storage):',
    '   - Ideal for PDFs, lecture recordings, and student assignment uploads.',
    '   - Signed URLs ensure only authenticated enrolled users can access files.',
    '',
    '2. Cloud Databases (MongoDB Atlas / Firestore / Cloud MySQL):',
    '   - Stores accounts, enrollments, deadlines, submissions, and grades.',
    '   - Replicated across availability zones so no academic data is lost.',
  ]);

  const storedPdf2 = await storage.uploadFile({
    buffer: pdf2,
    originalName: 'Lecture-02-Storage-and-Databases.pdf',
    mimeType: 'application/pdf',
    folder: `courses/${course1.id}/lectures`,
  });

  await db.createLecture({
    courseId: course1.id,
    title: 'Lecture 2: Object Storage (S3) & Managed Databases',
    description: 'How to pair S3/Firebase Storage with MongoDB Atlas or Cloud SQL.',
    type: 'pdf',
    ...storedPdf2,
    uploadedBy: instructor.id,
  });

  const pdf3 = createSamplePdfBuffer('SE-204 Lecture 1: REST APIs & JWT Auth', [
    'Instructor: Dr. Omar Hassan | UniCloud LMS',
    '----------------------------------------------------------------',
    '1. Role-Based Access Control (RBAC):',
    '   - Instructors can create courses, upload lectures, and grade work.',
    '   - Students can download materials, submit solutions, and track progress.',
  ]);

  const storedPdf3 = await storage.uploadFile({
    buffer: pdf3,
    originalName: 'Lecture-01-REST-and-JWT.pdf',
    mimeType: 'application/pdf',
    folder: `courses/${course2.id}/lectures`,
  });

  await db.createLecture({
    courseId: course2.id,
    title: 'Lecture 1: REST APIs & Role-Based Authentication',
    description: 'Securing Student and Instructor endpoints with JWT tokens.',
    type: 'pdf',
    ...storedPdf3,
    uploadedBy: instructor.id,
  });

  // Mark lecture 1 completed for student1
  await db.markLectureCompleted({
    lectureId: lecture1.id,
    courseId: course1.id,
    studentId: student1.id,
  });

  // Assignments with realistic upcoming deadlines
  const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  const assign1 = await db.createAssignment({
    courseId: course1.id,
    title: 'Assignment 1: Cloud Architecture Diagram',
    description:
      'Upload a PDF diagram showing how a university LMS separates Frontend, API, Cloud Database, and Object Storage.',
    deadline: daysFromNow(7),
    maxScore: 100,
    createdBy: instructor.id,
  });

  await db.createAssignment({
    courseId: course1.id,
    title: 'Assignment 2: S3 Signed URL Security Report',
    description:
      'Explain how pre-signed URLs protect private lecture PDFs and student submissions from unauthorized downloads.',
    deadline: daysFromNow(14),
    maxScore: 100,
    createdBy: instructor.id,
  });

  await db.createAssignment({
    courseId: course2.id,
    title: 'Lab 1: Build a Protected Express Endpoint',
    description: 'Submit a ZIP or PDF documenting your JWT middleware and role guard implementation.',
    deadline: daysFromNow(10),
    maxScore: 100,
    createdBy: instructor.id,
  });

  // Sample submission + grade for student1 on Assignment 1, and pending submission for student2
  const sampleSolution = createSamplePdfBuffer('Ali Mahmoud - Assignment 1 Solution', [
    'Student: Ali Mahmoud (student@unicloud.edu)',
    'Course: CS-301 Cloud Computing',
    'Summary: React Client -> Express API -> MongoDB Atlas + AWS S3 Storage.',
  ]);

  const storedSub1 = await storage.uploadFile({
    buffer: sampleSolution,
    originalName: 'Ali-Mahmoud-Cloud-Diagram.pdf',
    mimeType: 'application/pdf',
    folder: `courses/${course1.id}/submissions`,
  });

  await db.upsertSubmission({
    assignmentId: assign1.id,
    courseId: course1.id,
    studentId: student1.id,
    notes: 'Included multi-region backup and auto-scaling tier.',
    ...storedSub1,
    isLate: false,
    grade: 94,
    feedback: 'Excellent architecture breakdown and clear separation of storage and compute!',
    gradedAt: new Date().toISOString(),
    gradedBy: instructor.id,
  });

  const sampleSolution2 = createSamplePdfBuffer('Sara Khaled - Assignment 1 Solution', [
    'Student: Sara Khaled (sara@unicloud.edu)',
    'Course: CS-301 Cloud Computing',
    'Summary: Cloud deployment blueprint using Render + Firebase Storage.',
  ]);

  const storedSub2 = await storage.uploadFile({
    buffer: sampleSolution2,
    originalName: 'Sara-Khaled-Cloud-Blueprint.pdf',
    mimeType: 'application/pdf',
    folder: `courses/${course1.id}/submissions`,
  });

  await db.upsertSubmission({
    assignmentId: assign1.id,
    courseId: course1.id,
    studentId: student2.id,
    notes: 'Ready for review!',
    ...storedSub2,
    isLate: false,
  });

  console.log('[Seed] Demo university data initialized.');
}
