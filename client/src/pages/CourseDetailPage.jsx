import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Trash2,
  UploadCloud,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  apiRequest,
  formatDateTime,
  formatFileSize,
  getLectureFileUrl,
  getSubmissionFileUrl,
} from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';

export default function CourseDetailPage() {
  const { courseId } = useParams();
  const { user } = useAuth();

  const [tab, setTab] = useState('lectures');
  const [data, setData] = useState(null);
  const [allStudents, setAllStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Preview state for lecture PDF/video
  const [previewLecture, setPreviewLecture] = useState(null);

  // Instructor: upload lecture form
  const [lecTitle, setLecTitle] = useState('');
  const [lecDesc, setLecDesc] = useState('');
  const [lecUrl, setLecUrl] = useState('');
  const [lecFile, setLecFile] = useState(null);
  const [uploadingLec, setUploadingLec] = useState(false);

  // Instructor: create assignment form
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignDeadline, setAssignDeadline] = useState('');
  const [assignMax, setAssignMax] = useState(100);
  const [creatingAssign, setCreatingAssign] = useState(false);

  // Student: submit assignment state keyed by assignmentId
  const [submitFiles, setSubmitFiles] = useState({});
  const [submitNotes, setSubmitNotes] = useState({});
  const [submittingAssignId, setSubmittingAssignId] = useState(null);

  // Instructor: grading state keyed by submissionId
  const [gradeDrafts, setGradeDrafts] = useState({});
  const [gradingSubId, setGradingSubId] = useState(null);

  // Instructor: enroll student
  const [enrollEmail, setEnrollEmail] = useState('');
  const [enrollStudentId, setEnrollStudentId] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  async function loadCourse() {
    try {
      setLoading(true);
      const res = await apiRequest(`/courses/${courseId}`);
      setData(res);
      if (user.role === 'instructor') {
        const sRes = await apiRequest('/auth/students');
        setAllStudents(sRes.students || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourse();
  }, [courseId]);

  async function handleUploadLecture(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setUploadingLec(true);
    try {
      const form = new FormData();
      form.append('title', lecTitle);
      form.append('description', lecDesc);
      if (lecUrl.trim()) form.append('externalUrl', lecUrl.trim());
      if (lecFile) form.append('file', lecFile);

      await apiRequest(`/lectures/course/${courseId}`, {
        method: 'POST',
        body: form,
      });

      setLecTitle('');
      setLecDesc('');
      setLecUrl('');
      setLecFile(null);
      e.target.reset();
      setMessage('Lecture uploaded to cloud storage and published to all enrolled students.');
      await loadCourse();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingLec(false);
    }
  }

  async function handleDeleteLecture(lectureId) {
    if (!window.confirm('Delete this lecture from storage?')) return;
    setError('');
    try {
      await apiRequest(`/lectures/${lectureId}`, { method: 'DELETE' });
      if (previewLecture?.id === lectureId) setPreviewLecture(null);
      setMessage('Lecture deleted.');
      await loadCourse();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMarkLectureComplete(lectureId) {
    try {
      await apiRequest(`/lectures/${lectureId}/complete`, { method: 'POST' });
      await loadCourse();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateAssignment(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setCreatingAssign(true);
    try {
      await apiRequest(`/assignments/course/${courseId}`, {
        method: 'POST',
        body: {
          title: assignTitle,
          description: assignDesc,
          deadline: new Date(assignDeadline).toISOString(),
          maxScore: Number(assignMax) || 100,
        },
      });
      setAssignTitle('');
      setAssignDesc('');
      setAssignDeadline('');
      setAssignMax(100);
      setMessage('Assignment created with deadline.');
      await loadCourse();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreatingAssign(false);
    }
  }

  async function handleSubmitAssignment(e, assignmentId) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmittingAssignId(assignmentId);
    try {
      const form = new FormData();
      if (submitFiles[assignmentId]) form.append('file', submitFiles[assignmentId]);
      if (submitNotes[assignmentId]) form.append('notes', submitNotes[assignmentId]);

      await apiRequest(`/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: form,
      });

      setMessage('Solution uploaded successfully!');
      setSubmitFiles((prev) => ({ ...prev, [assignmentId]: null }));
      setSubmitNotes((prev) => ({ ...prev, [assignmentId]: '' }));
      await loadCourse();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingAssignId(null);
    }
  }

  async function handleGradeSubmission(submission, maxScore) {
    const draft = gradeDrafts[submission.id] || {
      grade: submission.grade ?? '',
      feedback: submission.feedback || '',
    };
    if (draft.grade === '' || draft.grade === undefined) return;
    setError('');
    setMessage('');
    setGradingSubId(submission.id);
    try {
      await apiRequest(`/assignments/submissions/${submission.id}/grade`, {
        method: 'PUT',
        body: { grade: Number(draft.grade), feedback: draft.feedback || '' },
      });
      setMessage(`Saved grade (${draft.grade}/${maxScore}) for ${submission.studentName}.`);
      await loadCourse();
    } catch (err) {
      setError(err.message);
    } finally {
      setGradingSubId(null);
    }
  }

  async function handleEnrollStudent(e) {
    e.preventDefault();
    if (!enrollStudentId && !enrollEmail.trim()) return;
    setError('');
    setMessage('');
    setEnrolling(true);
    try {
      const res = await apiRequest(`/courses/${courseId}/enroll`, {
        method: 'POST',
        body: enrollStudentId ? { studentId: enrollStudentId } : { email: enrollEmail.trim() },
      });
      setMessage(`Enrolled ${res.enrolledStudent.name} (${res.enrolledStudent.email}).`);
      setEnrollStudentId('');
      setEnrollEmail('');
      await loadCourse();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnrolling(false);
    }
  }

  async function handleRemoveStudent(studentId) {
    if (!window.confirm('Remove this student from the course?')) return;
    try {
      await apiRequest(`/courses/${courseId}/enroll/${studentId}`, { method: 'DELETE' });
      await loadCourse();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <div className="card">Loading course workspace...</div>;
  if (error && !data) return <div className="alert alert-error">{error}</div>;

  const { course, lectures, assignments, roster, progress } = data;
  const enrolledIds = new Set(roster.map((r) => r.id));
  const unenrolledStudents = allStudents.filter((s) => !enrolledIds.has(s.id));

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link to="/courses" className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} /> Back to Courses
        </Link>
      </div>

      <div className="card" style={{ marginBottom: 22 }}>
        <div className="item-row">
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="code-chip">{course.code}</span>
              <span className="badge badge-neutral">{course.semester}</span>
              {user.role === 'instructor' && (
                <span className="badge badge-primary">Join Code: {course.joinCode}</span>
              )}
            </div>
            <h1 className="page-title" style={{ marginTop: 8 }}>
              {course.title}
            </h1>
            <p className="page-subtitle">{course.description}</p>
            <div className="muted" style={{ marginTop: 6 }}>
              Instructor: <strong>{course.instructorName}</strong> · {course.studentCount} enrolled
              students
            </div>
          </div>

          {user.role === 'student' && progress && (
            <div style={{ minWidth: 240 }}>
              <ProgressBar
                value={progress.progressPercent}
                label="Your Course Progress"
                detail={`${progress.progressPercent}%`}
              />
              <div className="muted" style={{ marginTop: 6 }}>
                {progress.completedLectures}/{progress.totalLectures} lectures ·{' '}
                {progress.submittedAssignments}/{progress.totalAssignments} assignments
                {progress.averageGrade !== null ? ` · Avg ${progress.averageGrade}/100` : ''}
              </div>
            </div>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="tabs">
        <button
          className={`tab-btn ${tab === 'lectures' ? 'active' : ''}`}
          onClick={() => setTab('lectures')}
        >
          <FileText size={16} /> Lectures ({lectures.length})
        </button>
        <button
          className={`tab-btn ${tab === 'assignments' ? 'active' : ''}`}
          onClick={() => setTab('assignments')}
        >
          <ClipboardList size={16} /> Assignments ({assignments.length})
        </button>
        <button
          className={`tab-btn ${tab === 'roster' ? 'active' : ''}`}
          onClick={() => setTab('roster')}
        >
          <Users size={16} /> Students ({roster.length})
        </button>
      </div>

      {/* LECTURES TAB */}
      {tab === 'lectures' && (
        <div className="list-stack">
          {user.role === 'instructor' && (
            <div className="card">
              <div className="section-title">
                <UploadCloud size={18} color="#4f46e5" />
                Upload Lecture (PDF / Video / Link)
              </div>
              <form className="form-stack" onSubmit={handleUploadLecture}>
                <div className="form-row">
                  <div className="field">
                    <label>Lecture Title</label>
                    <input
                      className="input"
                      required
                      placeholder="e.g. Week 3: Auto-Scaling & Load Balancers"
                      value={lecTitle}
                      onChange={(e) => setLecTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Upload PDF or Video File (up to 100MB)</label>
                    <input
                      className="input"
                      type="file"
                      accept=".pdf,video/*"
                      onChange={(e) => setLecFile(e.target.files?.[0] || null)}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="field">
                    <label>Description (optional)</label>
                    <input
                      className="input"
                      placeholder="Topics covered in this lecture..."
                      value={lecDesc}
                      onChange={(e) => setLecDesc(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Or External Video URL (YouTube/Vimeo, optional)</label>
                    <input
                      className="input"
                      type="url"
                      placeholder="https://..."
                      value={lecUrl}
                      onChange={(e) => setLecUrl(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <button className="btn btn-primary" type="submit" disabled={uploadingLec}>
                    <UploadCloud size={16} />
                    {uploadingLec ? 'Uploading to Cloud Storage...' : 'Publish Lecture'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {previewLecture && (
            <div className="card">
              <div className="item-row" style={{ marginBottom: 12 }}>
                <strong>Preview: {previewLecture.title}</strong>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPreviewLecture(null)}
                >
                  Close Preview
                </button>
              </div>
              {previewLecture.type === 'video' ? (
                <video
                  className="video-player"
                  controls
                  src={getLectureFileUrl(previewLecture.id, true)}
                />
              ) : (
                <iframe
                  title={previewLecture.title}
                  className="pdf-frame"
                  src={getLectureFileUrl(previewLecture.id, true)}
                />
              )}
            </div>
          )}

          {lectures.length === 0 ? (
            <div className="card empty-state">No lectures uploaded yet.</div>
          ) : (
            lectures.map((lec) => (
              <div key={lec.id} className="item-card">
                <div className="item-row">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      {lec.type === 'video' ? (
                        <Film size={18} color="#0284c7" />
                      ) : (
                        <FileText size={18} color="#4f46e5" />
                      )}
                      <strong>{lec.title}</strong>
                      <span className="badge badge-neutral" style={{ textTransform: 'uppercase' }}>
                        {lec.type}
                      </span>
                      {lec.storageProvider && (
                        <span className="badge badge-info">
                          Stored in {lec.storageProvider.toUpperCase()}
                        </span>
                      )}
                      {user.role === 'student' && lec.completed && (
                        <span className="badge badge-success">
                          <CheckCircle2 size={12} /> Viewed
                        </span>
                      )}
                    </div>
                    {lec.description && (
                      <p className="muted" style={{ marginTop: 4 }}>
                        {lec.description}
                      </p>
                    )}
                    <div className="muted" style={{ marginTop: 4, fontSize: '0.79rem' }}>
                      {lec.fileName ? `${lec.fileName} (${formatFileSize(lec.size)}) · ` : ''}
                      Uploaded {formatDateTime(lec.createdAt)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {lec.storageKey && (
                      <>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setPreviewLecture(lec);
                            if (user.role === 'student' && !lec.completed) {
                              handleMarkLectureComplete(lec.id);
                            }
                          }}
                        >
                          <Eye size={14} /> Preview
                        </button>
                        <a
                          href={getLectureFileUrl(lec.id, false)}
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            if (user.role === 'student') {
                              setTimeout(loadCourse, 800);
                            }
                          }}
                        >
                          <Download size={14} /> Download
                        </a>
                      </>
                    )}

                    {lec.externalUrl && (
                      <a
                        href={lec.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (user.role === 'student' && !lec.completed) {
                            handleMarkLectureComplete(lec.id);
                          }
                        }}
                      >
                        <ExternalLink size={14} /> Open Video
                      </a>
                    )}

                    {user.role === 'student' && !lec.completed && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleMarkLectureComplete(lec.id)}
                      >
                        Mark Done
                      </button>
                    )}

                    {user.role === 'instructor' && (
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteLecture(lec.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ASSIGNMENTS TAB */}
      {tab === 'assignments' && (
        <div className="list-stack">
          {user.role === 'instructor' && (
            <div className="card">
              <div className="section-title">
                <ClipboardList size={18} color="#4f46e5" />
                Create Assignment
              </div>
              <form className="form-stack" onSubmit={handleCreateAssignment}>
                <div className="form-row">
                  <div className="field">
                    <label>Assignment Title</label>
                    <input
                      className="input"
                      required
                      placeholder="e.g. Assignment 3: Cloud Backup Strategy"
                      value={assignTitle}
                      onChange={(e) => setAssignTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Deadline</label>
                    <input
                      className="input"
                      type="datetime-local"
                      required
                      value={assignDeadline}
                      onChange={(e) => setAssignDeadline(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="field">
                    <label>Instructions</label>
                    <textarea
                      className="textarea"
                      placeholder="Describe deliverables and grading criteria..."
                      value={assignDesc}
                      onChange={(e) => setAssignDesc(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Max Score</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      max="1000"
                      value={assignMax}
                      onChange={(e) => setAssignMax(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <button className="btn btn-primary" type="submit" disabled={creatingAssign}>
                    {creatingAssign ? 'Creating...' : 'Create Assignment'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {assignments.length === 0 ? (
            <div className="card empty-state">No assignments posted yet.</div>
          ) : (
            assignments.map((assign) => {
              const isPastDeadline = new Date() > new Date(assign.deadline);
              const mySub = assign.mySubmission;
              const isGraded = mySub && mySub.grade !== null && mySub.grade !== undefined;

              return (
                <div key={assign.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="item-row">
                    <div>
                      <h3 style={{ fontSize: '1.08rem' }}>{assign.title}</h3>
                      <p className="muted" style={{ marginTop: 4 }}>
                        {assign.description || 'No additional instructions.'}
                      </p>
                      <div className="muted" style={{ marginTop: 6, fontSize: '0.82rem' }}>
                        Due: <strong>{formatDateTime(assign.deadline)}</strong> · Max Score:{' '}
                        <strong>{assign.maxScore}</strong>
                      </div>
                    </div>

                    {user.role === 'student' ? (
                      isGraded ? (
                        <span className="badge badge-success" style={{ fontSize: '0.85rem', padding: '5px 12px' }}>
                          Grade: {mySub.grade} / {assign.maxScore}
                        </span>
                      ) : mySub ? (
                        <span className="badge badge-info">
                          Submitted {mySub.isLate ? '(Late)' : '(On Time)'}
                        </span>
                      ) : isPastDeadline ? (
                        <span className="badge badge-danger">Past Deadline</span>
                      ) : (
                        <span className="badge badge-warning">Open</span>
                      )
                    ) : (
                      <span className="badge badge-primary">
                        {assign.submissionCount} submitted · {assign.gradedCount} graded
                      </span>
                    )}
                  </div>

                  {/* Student submission panel */}
                  {user.role === 'student' && (
                    <div
                      style={{
                        background: 'var(--surface-subtle)',
                        padding: 14,
                        borderRadius: 10,
                      }}
                    >
                      {mySub && (
                        <div style={{ marginBottom: isGraded ? 0 : 12 }}>
                          <div className="item-row">
                            <div className="muted">
                              Submitted on <strong>{formatDateTime(mySub.submittedAt)}</strong>
                              {mySub.fileName ? ` · File: ${mySub.fileName}` : ''}
                            </div>
                            {mySub.storageKey && (
                              <a
                                href={getSubmissionFileUrl(mySub.id)}
                                className="btn btn-secondary btn-sm"
                              >
                                <Download size={14} /> Download My File
                              </a>
                            )}
                          </div>
                          {mySub.notes && (
                            <div className="muted" style={{ marginTop: 4 }}>
                              Your note: {mySub.notes}
                            </div>
                          )}
                          {isGraded && (
                            <div
                              className="alert alert-success"
                              style={{ marginTop: 10, marginBottom: 0 }}
                            >
                              <strong>
                                Graded: {mySub.grade} / {assign.maxScore}
                              </strong>
                              {mySub.feedback ? ` — Instructor feedback: "${mySub.feedback}"` : ''}
                            </div>
                          )}
                        </div>
                      )}

                      {!isGraded && (
                        <form
                          className="form-stack"
                          onSubmit={(e) => handleSubmitAssignment(e, assign.id)}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                            {mySub ? 'Replace Submission' : 'Upload Your Solution'}
                          </div>
                          <div className="form-row">
                            <input
                              className="input"
                              type="file"
                              onChange={(e) =>
                                setSubmitFiles((prev) => ({
                                  ...prev,
                                  [assign.id]: e.target.files?.[0] || null,
                                }))
                              }
                            />
                            <input
                              className="input"
                              placeholder="Optional notes for instructor..."
                              value={submitNotes[assign.id] || ''}
                              onChange={(e) =>
                                setSubmitNotes((prev) => ({
                                  ...prev,
                                  [assign.id]: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div>
                            <button
                              className="btn btn-primary btn-sm"
                              type="submit"
                              disabled={submittingAssignId === assign.id}
                            >
                              <UploadCloud size={15} />
                              {submittingAssignId === assign.id
                                ? 'Uploading...'
                                : mySub
                                ? 'Update Submission'
                                : 'Submit Assignment'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Instructor submissions & grading table */}
                  {user.role === 'instructor' && (
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 10 }}>
                        Student Submissions ({assign.submissions.length})
                      </div>
                      {assign.submissions.length === 0 ? (
                        <div className="muted">No student submissions yet.</div>
                      ) : (
                        <div className="list-stack">
                          {assign.submissions.map((sub) => {
                            const draft = gradeDrafts[sub.id] || {
                              grade: sub.grade ?? '',
                              feedback: sub.feedback || '',
                            };
                            return (
                              <div
                                key={sub.id}
                                className="item-card"
                                style={{ background: 'var(--surface-subtle)' }}
                              >
                                <div className="item-row">
                                  <div>
                                    <strong>{sub.studentName}</strong>{' '}
                                    <span className="muted">({sub.studentEmail})</span>
                                    <div className="muted">
                                      Submitted {formatDateTime(sub.submittedAt)}
                                      {sub.fileName ? ` · ${sub.fileName}` : ''}
                                    </div>
                                    {sub.notes && <div className="muted">Note: {sub.notes}</div>}
                                  </div>
                                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                    {sub.isLate ? (
                                      <span className="badge badge-danger">Late</span>
                                    ) : (
                                      <span className="badge badge-info">On Time</span>
                                    )}
                                    {sub.grade !== null && sub.grade !== undefined && (
                                      <span className="badge badge-success">
                                        {sub.grade}/{assign.maxScore}
                                      </span>
                                    )}
                                    {sub.storageKey && (
                                      <a
                                        href={getSubmissionFileUrl(sub.id)}
                                        className="btn btn-secondary btn-sm"
                                      >
                                        <Download size={14} /> File
                                      </a>
                                    )}
                                  </div>
                                </div>

                                <div className="form-row">
                                  <input
                                    className="input"
                                    type="number"
                                    min="0"
                                    max={assign.maxScore}
                                    placeholder={`Grade out of ${assign.maxScore}`}
                                    value={draft.grade}
                                    onChange={(e) =>
                                      setGradeDrafts((prev) => ({
                                        ...prev,
                                        [sub.id]: { ...draft, grade: e.target.value },
                                      }))
                                    }
                                  />
                                  <input
                                    className="input"
                                    placeholder="Written feedback..."
                                    value={draft.feedback}
                                    onChange={(e) =>
                                      setGradeDrafts((prev) => ({
                                        ...prev,
                                        [sub.id]: { ...draft, feedback: e.target.value },
                                      }))
                                    }
                                  />
                                </div>
                                <div>
                                  <button
                                    className="btn btn-primary btn-sm"
                                    disabled={gradingSubId === sub.id || draft.grade === ''}
                                    onClick={() => handleGradeSubmission(sub, assign.maxScore)}
                                  >
                                    {gradingSubId === sub.id ? 'Saving...' : 'Save Grade'}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ROSTER TAB */}
      {tab === 'roster' && (
        <div className="list-stack">
          {user.role === 'instructor' && (
            <div className="card">
              <div className="section-title">
                <UserPlus size={18} color="#4f46e5" />
                Enroll Student
              </div>
              <form className="form-row" onSubmit={handleEnrollStudent} style={{ alignItems: 'end' }}>
                <div className="field">
                  <label>Select Registered Student</label>
                  <select
                    className="select"
                    value={enrollStudentId}
                    onChange={(e) => {
                      setEnrollStudentId(e.target.value);
                      setEnrollEmail('');
                    }}
                  >
                    <option value="">— Choose a student —</option>
                    {unenrolledStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Or Enter Student Email</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      type="email"
                      placeholder="student@unicloud.edu"
                      value={enrollEmail}
                      onChange={(e) => {
                        setEnrollEmail(e.target.value);
                        setEnrollStudentId('');
                      }}
                    />
                    <button className="btn btn-primary" type="submit" disabled={enrolling}>
                      Enroll
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          <div className="card">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Email</th>
                    <th>Department</th>
                    {user.role === 'instructor' && <th>Progress</th>}
                    {user.role === 'instructor' && <th>Avg Grade</th>}
                    {user.role === 'instructor' && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {roster.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-state">
                        No students enrolled yet. Share Join Code <strong>{course.joinCode}</strong>.
                      </td>
                    </tr>
                  ) : (
                    roster.map((student) => (
                      <tr key={student.id}>
                        <td>
                          <strong>{student.name}</strong>
                        </td>
                        <td className="muted">{student.email}</td>
                        <td>{student.department || '—'}</td>
                        {user.role === 'instructor' && (
                          <td style={{ minWidth: 160 }}>
                            {student.progress && (
                              <ProgressBar
                                value={student.progress.progressPercent}
                                detail={`${student.progress.progressPercent}%`}
                              />
                            )}
                          </td>
                        )}
                        {user.role === 'instructor' && (
                          <td>
                            {student.progress?.averageGrade !== null &&
                            student.progress?.averageGrade !== undefined
                              ? `${student.progress.averageGrade}/100`
                              : '—'}
                          </td>
                        )}
                        {user.role === 'instructor' && (
                          <td>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleRemoveStudent(student.id)}
                            >
                              Remove
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
