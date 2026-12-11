import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download } from 'lucide-react';
import { apiRequest, formatDateTime, getSubmissionFileUrl } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';

export default function GradesPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('all');
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  async function loadGrades() {
    try {
      setLoading(true);
      const res = await apiRequest('/dashboard/grades');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGrades();
  }, []);

  async function handleSaveGrade(item) {
    const draft = drafts[item.id] || {
      grade: item.grade ?? '',
      feedback: item.feedback || '',
    };
    if (draft.grade === '' || draft.grade === undefined) return;
    setSavingId(item.id);
    setError('');
    setMessage('');
    try {
      await apiRequest(`/assignments/submissions/${item.id}/grade`, {
        method: 'PUT',
        body: { grade: Number(draft.grade), feedback: draft.feedback || '' },
      });
      setMessage(`Updated grade for ${item.studentName} (${draft.grade}/${item.maxScore}).`);
      await loadGrades();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  if (loading) return <div className="card">Loading grades...</div>;
  if (error && !data) return <div className="alert alert-error">{error}</div>;

  if (user.role === 'student') {
    const { items, courseProgress } = data;
    return (
      <div>
        <div className="page-header">
          <div>
            <h1 className="page-title">Grades & Course Progress</h1>
            <p className="page-subtitle">
              View your grades out of 100, instructor feedback, and completion progress per course.
            </p>
          </div>
        </div>

        <div className="card-grid" style={{ marginBottom: 24 }}>
          {courseProgress.map((cp) => (
            <Link key={cp.courseId} to={`/courses/${cp.courseId}`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="item-row">
                <span className="code-chip">{cp.code}</span>
                {cp.averageGrade !== null && (
                  <span className="badge badge-success">Avg: {cp.averageGrade}/100</span>
                )}
              </div>
              <strong style={{ fontSize: '1rem' }}>{cp.title}</strong>
              <ProgressBar
                value={cp.progressPercent}
                label={`${cp.completedLectures}/${cp.totalLectures} lectures · ${cp.submittedAssignments}/${cp.totalAssignments} assignments`}
                detail={`${cp.progressPercent}%`}
              />
            </Link>
          ))}
        </div>

        <div className="card">
          <div className="section-title">
            <Award size={18} color="#059669" />
            Assignment Gradebook
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Assignment</th>
                  <th>Deadline</th>
                  <th>Status</th>
                  <th>Grade</th>
                  <th>Feedback</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No assignments yet.
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr key={row.assignmentId}>
                      <td>
                        <span className="code-chip">{row.courseCode}</span>
                      </td>
                      <td>
                        <Link
                          to={`/courses/${row.courseId}`}
                          style={{ fontWeight: 600, color: 'var(--primary)' }}
                        >
                          {row.assignmentTitle}
                        </Link>
                      </td>
                      <td className="muted">{formatDateTime(row.deadline)}</td>
                      <td>
                        {row.status === 'graded' && (
                          <span className="badge badge-success">Graded</span>
                        )}
                        {row.status === 'submitted' && (
                          <span className="badge badge-info">Submitted</span>
                        )}
                        {row.status === 'pending' && (
                          <span className="badge badge-warning">Pending</span>
                        )}
                        {row.status === 'missing' && (
                          <span className="badge badge-danger">Overdue</span>
                        )}
                      </td>
                      <td>
                        {row.grade !== null ? (
                          <strong>
                            {row.grade}/{row.maxScore} ({row.letterGrade})
                          </strong>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="muted">{row.feedback || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Instructor Gradebook
  const filtered = data.items.filter((item) => {
    const graded = item.grade !== null && item.grade !== undefined;
    if (filter === 'pending') return !graded;
    if (filter === 'graded') return graded;
    return true;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Instructor Gradebook</h1>
          <p className="page-subtitle">
            Review student submissions across all courses, download files, and assign grades out of 100.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {['all', 'pending', 'graded'].map((f) => (
            <button
              key={f}
              className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilter(f)}
              style={{ textTransform: 'capitalize' }}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Course & Assignment</th>
                <th>Submission</th>
                <th>Grade / 100</th>
                <th>Feedback</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No submissions match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const draft = drafts[item.id] || {
                    grade: item.grade ?? '',
                    feedback: item.feedback || '',
                  };
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.studentName}</strong>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {item.studentEmail}
                        </div>
                      </td>
                      <td>
                        <span className="code-chip">{item.courseCode}</span>
                        <div style={{ fontWeight: 600, marginTop: 4 }}>{item.assignmentTitle}</div>
                      </td>
                      <td>
                        <div className="muted">{formatDateTime(item.submittedAt)}</div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
                          {item.isLate && <span className="badge badge-danger">Late</span>}
                          {item.storageKey && (
                            <a
                              href={getSubmissionFileUrl(item.id)}
                              className="btn btn-secondary btn-sm"
                            >
                              <Download size={13} /> File
                            </a>
                          )}
                        </div>
                      </td>
                      <td style={{ width: 120 }}>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          max={item.maxScore}
                          value={draft.grade}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.id]: { ...draft, grade: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td style={{ minWidth: 200 }}>
                        <input
                          className="input"
                          placeholder="Feedback..."
                          value={draft.feedback}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.id]: { ...draft, feedback: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={savingId === item.id || draft.grade === ''}
                          onClick={() => handleSaveGrade(item)}
                        >
                          {savingId === item.id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
