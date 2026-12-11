import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Cloud,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Smartphone,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [department, setDepartment] = useState('Computer Science');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, password, role, department });
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(demoEmail, demoPassword) {
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, demoPassword);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-icon">
              <GraduationCap size={22} />
            </div>
            <strong style={{ fontSize: '1.15rem' }}>UniCloud LMS</strong>
          </div>

          <h1>Your Entire University Classroom, Hosted in the Cloud.</h1>
          <p>
            Upload lectures once, submit assignments from any device, and track grades and course
            progress in real time — engineered to scale from 10 to 10,000+ students.
          </p>

          <ul className="feature-list">
            <li>
              <Smartphone size={18} color="#38bdf8" />
              Open from anywhere — phone, tablet, or laptop
            </li>
            <li>
              <UploadCloud size={18} color="#38bdf8" />
              Instructors upload PDFs & videos once to cloud storage; everyone sees them
            </li>
            <li>
              <Cloud size={18} color="#38bdf8" />
              Automatic cloud backup with AWS S3 / Firebase Storage & Cloud DB adapters
            </li>
            <li>
              <ShieldCheck size={18} color="#38bdf8" />
              Separate Student & Instructor accounts with role-based permissions
            </li>
            <li>
              <CheckCircle2 size={18} color="#38bdf8" />
              Live grades out of 100, instructor feedback, and visual progress bars
            </li>
          </ul>
        </div>

        <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: 28 }}>
          Core Flow: Upload Lecture PDF → Cloud Storage → Student Downloads → Submits Solution →
          Instructor Grades → Progress Dashboard
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
            <button
              type="button"
              className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`btn ${mode === 'register' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          <h2 style={{ fontSize: '1.3rem', marginBottom: 4 }}>
            {mode === 'login' ? 'Welcome back' : 'Join UniCloud LMS'}
          </h2>
          <p className="muted" style={{ marginBottom: 18 }}>
            {mode === 'login'
              ? 'Sign in with your university student or instructor account.'
              : 'Create a new student or instructor account in seconds.'}
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form className="form-stack" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <div className="field">
                  <label>Full Name</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Nour Ahmed"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="form-row">
                  <div className="field">
                    <label>Account Role</label>
                    <select
                      className="select"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    >
                      <option value="student">Student</option>
                      <option value="instructor">Instructor</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Department</label>
                    <input
                      className="input"
                      placeholder="Computer Science"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="field">
              <label>University Email</label>
              <input
                className="input"
                type="email"
                required
                placeholder="name@unicloud.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Password</label>
              <input
                className="input"
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          <div className="demo-box">
            <div className="demo-box-title">One-Click Presentation Demo Accounts</div>
            <div className="demo-buttons">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={submitting}
                onClick={() => handleDemoLogin('instructor@unicloud.edu', 'instructor123')}
              >
                Instructor Demo
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={submitting}
                onClick={() => handleDemoLogin('student@unicloud.edu', 'student123')}
              >
                Student Demo
              </button>
            </div>
            <div className="muted" style={{ marginTop: 8, fontSize: '0.76rem' }}>
              Instructor: instructor@unicloud.edu / instructor123
              <br />
              Student: student@unicloud.edu / student123
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
