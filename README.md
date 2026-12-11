# UniCloud LMS — Cloud University Learning Management System

A cloud-ready Learning Management System built with **React + Node.js (Express)** designed to replace single-computer university setups with an anywhere-accessible, backed-up, horizontally scalable cloud platform.

## Why Cloud?
- **Access from anywhere:** Responsive interface works on phones, tablets, and laptops.
- **Upload once, everyone sees it:** Instructors upload lecture PDFs/videos once to cloud storage and all enrolled students access them immediately.
- **No lost files:** Lectures and student assignment solutions are stored in durable cloud object storage (**AWS S3** or **Firebase Storage**) and metadata in a managed cloud database (**MongoDB Atlas** or **Firebase Firestore**).
- **Scales from 10 to 10,000+ students:** Stateless JWT-authenticated API servers can scale horizontally behind any cloud load balancer while storage and database scale independently.

## Core Flow
```
Instructor uploads lecture PDF/video
  -> Stored in Cloud Storage (AWS S3 / Firebase Storage / Local fallback)
  -> Student logs in from laptop or phone
  -> Previews or downloads lecture (auto-tracked for progress)
  -> Submits assignment solution before deadline
  -> Instructor downloads submission & grades out of 100 + feedback
  -> Student sees grade, letter grade, feedback, and progress bar on Dashboard
```

## Features Built
- **Accounts & Role Permissions:** Student and Instructor registration/login with bcrypt hashing, JWT auth, and strict role-based API middleware.
- **Courses:** Instructors create courses with auto-generated join codes and enroll/remove students; students join by code or catalog.
- **Lectures:** Upload PDFs, video files (up to 100 MB), or external video links; inline PDF viewer, HTML5 video player, download, and automatic completion tracking.
- **Assignments:** Instructor creates assignments with deadlines and max scores (default 100); students upload solutions with automatic On-Time / Late tracking.
- **Grades & Progress:** Grade out of 100, letter grades (A–F), written instructor feedback, per-course & overall progress bars, Student Dashboard, and Instructor Quick-Grade Dashboard.
- **Pluggable Cloud Adapters:** Runs locally out of the box (`DB_PROVIDER=local`, `STORAGE_PROVIDER=local`), and switches to **MongoDB Atlas**, **AWS S3**, or **Firebase (Firestore + Storage)** purely via `.env`.

## Quick Start (Runs Locally Out of the Box)
```bash
# 1. Install backend and frontend dependencies
npm run install:all

# 2. (Optional) Copy environment template
cp .env.example .env

# 3. Run both Express API (port 5000) and React app (port 5173)
npm run dev
```
Open **http://localhost:5173** in your browser.

### Pre-Seeded Demo Accounts
| Role | Email | Password |
|---|---|---|
| Instructor | `instructor@unicloud.edu` | `instructor123` |
| Student | `student@unicloud.edu` | `student123` |
| Student 2 | `sara@unicloud.edu` | `student123` |

## Architecture
```
[ Phone / Laptop Browser ]
            │
            ▼
  [ React + Vite Frontend ]
            │  REST API + JWT
            ▼
  [ Node.js + Express API ]  <-- Stateless, horizontally scalable
       │               │
       ▼               ▼
 [ DB Adapter ]  [ Storage Adapter ]
  ├─ local        ├─ local
  ├─ mongodb      ├─ s3 (AWS S3 + Pre-Signed URLs)
  └─ firebase     └─ firebase (Firebase Storage + Signed URLs)
```

## Cloud Deployment
See [DEPLOYMENT.md](./DEPLOYMENT.md) for step-by-step instructions on deploying to:
- **Render + MongoDB Atlas + AWS S3** (fastest for university presentations)
- **AWS EC2 + S3 + MongoDB Atlas** (Docker Compose)
- **Vercel (Frontend) + Render/Azure (Backend) + Firebase**
- **Azure App Service / Google Cloud Run**
