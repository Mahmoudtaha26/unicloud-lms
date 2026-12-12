# Cloud Deployment Guide — UniCloud LMS

UniCloud LMS is built with pluggable **Database** and **File Storage** adapters so you can develop locally with zero setup and switch to real cloud infrastructure using environment variables only.

---

## 1. Set Up Cloud File Storage (Choose One)

### Option A: AWS S3 (Recommended)
1. Open the AWS Console → **S3** → **Create bucket** (e.g., `unicloud-lms-files`).
2. Keep **Block all public access** enabled (UniCloud LMS uses secure time-limited pre-signed URLs so only logged-in enrolled users can download files).
3. Go to **IAM** → **Users** → **Create user** → attach policy allowing `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `arn:aws:s3:::unicloud-lms-files/*`.
4. Generate an Access Key and set these environment variables:
```env
STORAGE_PROVIDER=s3
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_S3_BUCKET=unicloud-lms-files
```

### Option B: Firebase Storage (+ Optional Firestore Database)
1. Go to [Firebase Console](https://console.firebase.google.com) → **Create Project**.
2. Enable **Firestore Database** and **Storage**.
3. Go to **Project Settings → Service Accounts → Generate new private key** (downloads JSON).
4. Set environment variables:
```env
DB_PROVIDER=firebase
STORAGE_PROVIDER=firebase
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
FIREBASE_SERVICE_ACCOUNT_JSON={"type":"service_account",...}
```

---

## 2. Set Up Cloud Database

### Option A: MongoDB Atlas (Free Tier M0)
1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas) → Create free cluster.
2. Under **Database Access**, create a database user and password.
3. Under **Network Access**, allow access (`0.0.0.0/0` for PaaS platforms like Render/Azure).
4. Click **Connect → Drivers** and copy your connection string:
```env
DB_PROVIDER=mongodb
MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/unicloud_lms?retryWrites=true&w=majority
```

### Option B: Firebase Firestore
Use the Firebase variables shown above (`DB_PROVIDER=firebase`).

---

## 3. Host the Application in the Cloud

### Path A: Full-Stack Vercel (Recommended — Single Project, Frontend + Express API)
This repo includes root `vercel.json` and `api/index.js` so Vercel builds the React Vite frontend (`client/dist`) and deploys the Express API as a Node.js Serverless Function (`/api/*`) in one project:
1. Push this repo to GitHub.
2. In [Vercel](https://vercel.com), click **Add New → Project** and import your GitHub repo.
3. Keep **Root Directory** at the repository root (`.`) — Vercel automatically reads `vercel.json`.
4. Add your **Environment Variables** in Vercel Project Settings:
   - Required for persistent cloud DB (MongoDB Atlas):
     ```env
     NODE_ENV=production
     JWT_SECRET=<your-long-random-secret>
     DB_PROVIDER=mongodb
     MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/unicloud_lms?retryWrites=true&w=majority
     STORAGE_PROVIDER=local
     ```
   - To persist uploaded PDFs/assignments across cold starts, switch `STORAGE_PROVIDER=s3` (AWS S3, Supabase Storage S3, or Cloudflare R2) or `STORAGE_PROVIDER=firebase` and add the matching storage keys from Section 1.
   - *(Note: Vercel Serverless Functions have a 4.5 MB request body limit for direct file uploads; use external video links for large lecture videos.)*
5. Click **Deploy** — both the React app and `/api/*` will be live on your `https://<project>.vercel.app` URL!

### Path B: Render (Single Container Web Service)
This repo includes `render.yaml` which builds the React frontend and serves both Frontend + Express API from one Render Web Service:
1. Push this repo to GitHub.
2. In [Render](https://render.com), click **New → Blueprint** and select your repo (or **New → Web Service**).
3. Build Command:
   ```bash
   npm --prefix server install && npm --prefix client install && npm --prefix client run build
   ```
4. Start Command:
   ```bash
   npm --prefix server start
   ```
5. Add your environment variables (`JWT_SECRET`, `DB_PROVIDER`, `MONGODB_URI`, `STORAGE_PROVIDER`, AWS S3 / Firebase keys).
6. Render gives you a live `https://unicloud-lms.onrender.com` URL accessible on any phone or laptop!

### Path C: Split Hosting — Vercel (Frontend) + Render / Azure App Service (Backend)
1. Deploy `server/` to Render or Azure App Service with `CORS_ORIGIN=https://your-app.vercel.app`.
2. In [Vercel](https://vercel.com), import the repo with **Root Directory** set to `client`.
3. Add environment variable:
   ```env
   VITE_API_URL=https://your-backend-url.onrender.com/api
   ```
4. Deploy — `client/vercel.json` handles React Router SPA rewrites automatically.

### Path D: AWS EC2 / Google Cloud Run / Azure Container Apps (Docker)
This repo includes a multi-stage `Dockerfile` and `docker-compose.yml`:
```bash
# On an AWS EC2 Ubuntu instance with Docker installed:
git clone <your-repo-url>
cd <repo>
cp .env.example .env
# Edit .env with JWT_SECRET, AWS S3, and MongoDB Atlas credentials
docker compose up -d --build
```
The app will be live on port `5000` (put Nginx or an AWS Application Load Balancer in front for HTTPS + auto-scaling).

---

## 4. Presentation Demo Checklist
1. Open the app on your laptop **and** on your phone to show responsive cloud access.
2. Point to the bottom-left **Cloud Status Pill** showing the active DB & Storage provider.
3. Log in as **Instructor** (`instructor@unicloud.edu` / `instructor123`):
   - Create a course or open `CS-301`.
   - Upload a lecture PDF (goes to S3 / Firebase Storage / Local).
   - Create a new assignment with a deadline.
4. Log in as **Student** (`student@unicloud.edu` / `student123`) in another browser/phone:
   - Download/preview the uploaded lecture PDF (progress bar increases immediately).
   - Upload an assignment solution file.
5. Switch back to **Instructor**:
   - Open Dashboard → Pending Submissions Queue → download solution → enter grade out of 100 + feedback → Save.
6. Switch back to **Student**:
   - Refresh Dashboard / Grades page to show the live grade, letter grade, feedback, and updated progress bar!
