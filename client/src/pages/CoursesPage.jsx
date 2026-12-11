import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Plus, Users, FileText, ClipboardList, KeyRound } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ProgressBar from '../components/ProgressBar.jsx';

export default function CoursesPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Instructor create course form
  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [semester, setSemester] = useState('Fall 2026');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  // Student join code form
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);

  async function loadCourses() {
    try {
      setLoading(true);
      const data = await apiRequest('/courses');
      setCourses(data.courses || []);
      setAvailableCourses(data.availableCourses || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  async function handleCreateCourse(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setCreating(true);
    try {
      const res = await apiRequest('/courses', {
        method: 'POST',
        body: { code, title, semester, description },
      });
      setMessage(`Created course ${res.course.code} (Join Code: ${res.course.joinCode}).`);
      setCode('');
      setTitle('');
      setDescription('');
      setShowCreate(false);
      await loadCourses();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinCourse(payload) {
    setError('');
    setMessage('');
    setJoining(true);
    try {
      const res = await apiRequest('/courses/join', {
        method: 'POST',
        body: payload,
      });
      setMessage(res.message);
      setJoinCode('');
      await loadCourses();
    } catch (err) {
      setError(err.message);
    } finally {
      setJoining(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {user.role === 'instructor' ? 'My Courses' : 'Courses & Enrollment'}
          </h1>
          <p className="page-subtitle">
            {user.role === 'instructor'
              ? 'Create university courses, share join codes, and upload lectures once for all students.'
              : 'Access your enrolled courses or join new courses with a course code.'}
          </p>
        </div>

        {user.role === 'instructor' && (
          <button className="btn btn-primary" onClick={() => setShowCreate((s) => !s)}>
            <Plus size={16} />
            {showCreate ? 'Close Form' : 'Create Course'}
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {user.role === 'instructor' && showCreate && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="section-title">Create New Course</div>
          <form className="form-stack" onSubmit={handleCreateCourse}>
            <div className="form-row">
              <div className="field">
                <label>Course Code</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. CS-402"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Semester</label>
                <input
                  className="input"
                  placeholder="Fall 2026"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label>Course Title</label>
              <input
                className="input"
                required
                placeholder="e.g. Distributed Cloud Systems"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Description</label>
              <textarea
                className="textarea"
                placeholder="Brief syllabus overview..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <button className="btn btn-primary" type="submit" disabled={creating}>
                {creating ? 'Creating...' : 'Create Course'}
              </button>
            </div>
          </form>
        </div>
      )}

      {user.role === 'student' && (
        <div className="card" style={{ marginBottom: 22 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (joinCode.trim()) handleJoinCourse({ joinCode: joinCode.trim() });
            }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}
          >
            <KeyRound size={18} color="#4f46e5" />
            <strong style={{ fontSize: '0.92rem' }}>Join Course by Code:</strong>
            <input
              className="input"
              style={{ maxWidth: 220 }}
              placeholder="e.g. CLD301"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            />
            <button className="btn btn-primary btn-sm" type="submit" disabled={joining}>
              {joining ? 'Joining...' : 'Join Course'}
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <div className="card">Loading courses...</div>
      ) : courses.length === 0 ? (
        <div className="card empty-state">
          {user.role === 'instructor'
            ? 'No courses yet. Click "Create Course" to get started.'
            : 'You are not enrolled in any courses yet. Use a join code or enroll below.'}
        </div>
      ) : (
        <div className="card-grid">
          {courses.map((course) => (
            <Link key={course.id} to={`/courses/${course.id}`} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="item-row">
                <span className="code-chip">{course.code}</span>
                <span className="badge badge-neutral">{course.semester}</span>
              </div>
              <div>
                <h2 style={{ fontSize: '1.1rem', marginBottom: 4 }}>{course.title}</h2>
                <p className="muted" style={{ fontSize: '0.84rem' }}>
                  {course.description || 'No description provided.'}
                </p>
              </div>
              <div className="muted" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: '0.8rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Users size={14} /> {course.studentCount} students
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <FileText size={14} /> {course.lectureCount} lectures
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <ClipboardList size={14} /> {course.assignmentCount} assignments
                </span>
              </div>

              {user.role === 'instructor' ? (
                <div style={{ marginTop: 'auto', paddingTop: 6, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="muted">Join Code: <strong>{course.joinCode}</strong></span>
                  <span style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.85rem' }}>
                    Open →
                  </span>
                </div>
              ) : (
                course.progress && (
                  <div style={{ marginTop: 'auto' }}>
                    <ProgressBar
                      value={course.progress.progressPercent}
                      label={`Instructor: ${course.instructorName}`}
                      detail={`${course.progress.progressPercent}%`}
                    />
                  </div>
                )
              )}
            </Link>
          ))}
        </div>
      )}

      {user.role === 'student' && availableCourses.length > 0 && (
        <div style={{ marginTop: 30 }}>
          <h2 className="section-title">
            <BookOpen size={18} color="#4f46e5" />
            Available University Courses
          </h2>
          <div className="card-grid">
            {availableCourses.map((course) => (
              <div key={course.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="item-row">
                  <span className="code-chip">{course.code}</span>
                  <span className="badge badge-neutral">{course.semester}</span>
                </div>
                <h3 style={{ fontSize: '1.04rem' }}>{course.title}</h3>
                <p className="muted">{course.description}</p>
                <div className="muted">Instructor: {course.instructorName}</div>
                <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                  <button
                    className="btn btn-primary btn-sm"
                    disabled={joining}
                    onClick={() => handleJoinCourse({ courseId: course.id })}
                  >
                    Enroll Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
