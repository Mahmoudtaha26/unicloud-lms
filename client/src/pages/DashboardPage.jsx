import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Users,
} from 'lucide-react';
import { apiRequest, formatDateTime, getSubmissionFileUrl } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [gradingId, setGradingId] = useState(null);
  const [gradeInputs, setGradeInputs] = useState({});
  const [message, setMessage] = useState('');

  async function loadDashboard() {
    try {
      setLoading(true);
      const res = await apiRequest('/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleQuickGrade(sub) {
    const entry = gradeInputs[sub.id] || {};
    if (entry.grade === undefined || entry.grade === '') return;
    setGradingId(sub.id);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/assignments/submissions/${sub.id}/grade`, {
        method: 'PUT',
        body: { grade: Number(entry.grade), feedback: entry.feedback || '' },
      });
      setMessage(`Graded ${sub.studentName}'s submission (${entry.grade}/${sub.maxScore}).`);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setGradingId(null);
    }
  }

  if (loading) return <div className="card">Loading dashboard...</div>;
  if (error && !data) return <div className="alert alert-error">{error}</div>;

  if (user.role === 'student') {
    const { stats, courseSummaries, upcomingDeadlines, recentGrades } = data;
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Welcome back, {user.name}</h1>
            <p className="page-subtitle">
              Track your lectures, assignment deadlines, grades out of 100, and course progress.
            </p>
          </div>
          <Link to="/courses" className="btn btn-primary">
            <BookOpen size={16} />
            Browse Courses
          </Link>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <span>Overall Progress</span>
              <CheckCircle2 size={18} color="#4f46e5" />
            </div>
            <div className="stat-value">{stats.overallProgress}%</div>
            <ProgressBar value={stats.overallProgress} />
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Average Grade</span>
              <Award size={18} color="#059669" />
            </div>
            <div className="stat-value">
              {stats.averageGrade !== null ? `${stats.averageGrade}/100` : '—'}
            </div>
            <div className="stat-note">Letter Grade: {stats.letterGrade}</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Lectures Completed</span>
              <FileText size={18} color="#0284c7" />
            </div>
            <div className="stat-value">
              {stats.completedLectures} / {stats.totalLectures}
            </div>
            <div className="stat-note">Across {stats.enrolledCourses} enrolled courses</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span>Assignments Submitted</span>
              <ClipboardList size={18} color="#d97706" />
            </div>
            <div className="stat-value">
              {stats.submittedAssignments} / {stats.totalAssignments}
            </div>
            <div className="stat-note">Auto-tracked with deadline status</div>
          </div>
        </div>

        <div className="two-col">
          <div className="card">
            <div className="section-title">
              <BookOpen size={18} color="#4f46e5" />
              Course Progress
            </div>
            {courseSummaries.length === 0 ? (
              <div className="empty-state">
                You are not enrolled in any courses yet.{' '}
                <Link to="/courses" style={{ color: '#4f46e5', fontWeight: 600 }}>
                  Join a course
                </Link>
                .
              </div>
            ) : (
              <div className="list-stack">
                {courseSummaries.map((c) => (
                  <Link key={c.id} to={`/courses/${c.id}`} className="item-card">
                    <div className="item-row">
                      <div>
                        <span className="code-chip">{c.code}</span>
                        <h3 style={{ fontSize: '1rem', marginTop: 6 }}>{c.title}</h3>
                      </div>
                      {c.averageGrade !== null && (
                        <span className="badge badge-success">Avg: {c.averageGrade}/100</span>
                      )}
                    </div>
                    <ProgressBar
                      value={c.progressPercent}
                      label={`${c.completedLectures}/${c.totalLectures} lectures · ${c.submittedAssignments}/${c.totalAssignments} assignments`}
                      detail={`${c.progressPercent}%`}
                    />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="list-stack">
            <div className="card">
              <div className="section-title">
                <CalendarClock size={18} color="#d97706" />
                Assignment Deadlines
              </div>
              {upcomingDeadlines.length === 0 ? (
                <div className="empty-state">No assignments yet.</div>
              ) : (
                <div className="list-stack">
                  {upcomingDeadlines.map((a) => {
                    const isOverdue = !a.submission && new Date() > new Date(a.deadline);
                    return (
                      <Link key={a.id} to={`/courses/${a.courseId}`} className="item-card">
                        <div className="item-row">
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{a.title}</div>
                            <div className="muted">
                              {a.courseCode} · Due {formatDateTime(a.deadline)}
                            </div>
                          </div>
                          {a.submission?.grade !== null && a.submission?.grade !== undefined ? (
                            <span className="badge badge-success">
                              {a.submission.grade}/{a.maxScore}
                            </span>
                          ) : a.submission ? (
                            <span className="badge badge-info">Submitted</span>
                          ) : isOverdue ? (
                            <span className="badge badge-danger">Overdue</span>
                          ) : (
                            <span className="badge badge-warning">Pending</span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card">
              <div className="section-title">
                <Award size={18} color="#059669" />
                Recent Grades & Feedback
              </div>
              {recentGrades.length === 0 ? (
                <div className="empty-state">No graded assignments yet.</div>
              ) : (
                <div className="list-stack">
                  {recentGrades.map((g) => (
                    <div key={g.id} className="item-card">
                      <div className="item-row">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                            {g.assignmentTitle}
                          </div>
                          <div className="muted">{g.courseCode}</div>
                        </div>
                        <span className="badge badge-success">
                          {g.grade}/{g.maxScore} ({g.letterGrade})
                        </span>
                      </div>
                      {g.feedback && <div className="muted">“{g.feedback}”</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Instructor Dashboard
  const { stats, courseSummaries, pendingQueue } = data;
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Instructor Dashboard</h1>
          <p className="page-subtitle">
            Manage courses, publish lectures to cloud storage, and grade student submissions.
          </p>
        </div>
        <Link to="/courses" className="btn btn-primary">
          <BookOpen size={16} />
          Manage Courses
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span>Active Courses</span>
            <BookOpen size={18} color="#4f46e5" />
          </div>
          <div className="stat-value">{stats.totalCourses}</div>
          <div className="stat-note">{stats.totalLectures} uploaded lectures</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Enrolled Students</span>
            <Users size={18} color="#0284c7" />
          </div>
          <div className="stat-value">{stats.totalStudents}</div>
          <div className="stat-note">Unique students across courses</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Pending to Grade</span>
            <ClipboardList size={18} color="#d97706" />
          </div>
          <div className="stat-value">{stats.pendingGrades}</div>
          <div className="stat-note">{stats.totalSubmissions} total submissions</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Class Average</span>
            <Award size={18} color="#059669" />
          </div>
          <div className="stat-value">
            {stats.averageClassGrade !== null ? `${stats.averageClassGrade}/100` : '—'}
          </div>
          <div className="stat-note">Across graded assignments</div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="section-title">
            <ClipboardList size={18} color="#d97706" />
            Pending Submissions Queue ({pendingQueue.length})
          </div>
          {pendingQueue.length === 0 ? (
            <div className="empty-state">All student submissions have been graded!</div>
          ) : (
            <div className="list-stack">
              {pendingQueue.map((sub) => {
                const entry = gradeInputs[sub.id] || { grade: '', feedback: '' };
                return (
                  <div key={sub.id} className="item-card">
                    <div className="item-row">
                      <div>
                        <div style={{ fontWeight: 700 }}>{sub.studentName}</div>
                        <div className="muted">
                          {sub.courseCode} · {sub.assignmentTitle}
                        </div>
                        <div className="muted">Submitted {formatDateTime(sub.submittedAt)}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        {sub.isLate && <span className="badge badge-danger">Late</span>}
                        {sub.fileName && (
                          <a
                            href={getSubmissionFileUrl(sub.id)}
                            className="btn btn-secondary btn-sm"
                          >
                            <Download size={14} />
                            Download
                          </a>
                        )}
                      </div>
                    </div>

                    {sub.notes && <div className="muted">Note: {sub.notes}</div>}

                    <div className="form-row">
                      <input
                        className="input"
                        type="number"
                        min="0"
                        max={sub.maxScore}
                        placeholder={`Grade (0-${sub.maxScore})`}
                        value={entry.grade}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [sub.id]: { ...entry, grade: e.target.value },
                          }))
                        }
                      />
                      <input
                        className="input"
                        placeholder="Feedback for student..."
                        value={entry.feedback}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [sub.id]: { ...entry, feedback: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={gradingId === sub.id || entry.grade === ''}
                        onClick={() => handleQuickGrade(sub)}
                      >
                        {gradingId === sub.id ? 'Saving...' : 'Save Grade'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="section-title">
            <BookOpen size={18} color="#4f46e5" />
            Your Courses
          </div>
          {courseSummaries.length === 0 ? (
            <div className="empty-state">Create your first course from the Courses page.</div>
          ) : (
            <div className="list-stack">
              {courseSummaries.map((c) => (
                <Link key={c.id} to={`/courses/${c.id}`} className="item-card">
                  <div className="item-row">
                    <div>
                      <span className="code-chip">{c.code}</span>
                      <h3 style={{ fontSize: '1rem', marginTop: 6 }}>{c.title}</h3>
                    </div>
                    <span className="badge badge-neutral">Join: {c.joinCode}</span>
                  </div>
                  <div className="muted">
                    {c.studentCount} students · {c.lectureCount} lectures · {c.assignmentCount}{' '}
                    assignments
                    {c.pendingCount > 0 ? ` · ${c.pendingCount} pending grade` : ''}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
