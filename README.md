# Online Test Management System

Spring Boot + MySQL backend (`backend/`), React + Vite frontend (`frontend/`), MySQL setup script (`database/schema.sql`).

## Run locally (Windows quick start)
From this folder run: `powershell -ExecutionPolicy Bypass -File .\start.ps1`. It stops old servers on ports 8080 and 5173 to 5175 and starts the backend and frontend from this copy.

## Run locally (manual)
Requires JDK 17+, Maven, Node 18+, MySQL 8.
1. Database: `mysql -u root -p < database/schema.sql` (optional, the backend also creates tables itself).
2. Backend: set `DB_PASSWORD` in `backend/.env`, then `cd backend && mvn clean spring-boot:run` (port 8080).
3. Frontend: `cd frontend && npm install && npm run dev` (port 5173).
4. Sign in with admin@exam.com / Admin@123 or user@exam.com / User@123, then change both passwords.

Existing database from an older version: run `ALTER TABLE questions MODIFY COLUMN type VARCHAR(30) NOT NULL;` once.

## Before launch checklist
- Custom domain: buy a domain, point its DNS A record to your server, and serve the built frontend (`npm run build`, folder `frontend/dist`) with HTTPS. Use a reverse proxy (for example nginx) that serves `dist` and forwards `/api` to `localhost:8080`, so the browser sees one origin.
- Favicon: included at `frontend/public/favicon.svg`. Replace it with your own logo if you have one.
- No "Made with AI" tag: none exists in this project. Check your hosting provider adds no badge.
- Privacy policy and terms: pages at `/privacy` and `/terms` (`frontend/src/pages/Legal.jsx`). Set `VITE_ORG_NAME` and `VITE_CONTACT_EMAIL` in `frontend/.env`, and have the text reviewed for your jurisdiction.
- Security: change `JWT_SECRET` and `DB_PASSWORD` in `backend/.env`, and change the sample account passwords.

## More files
- `DEPLOY.md`: how to put the application online for students anywhere.
- `postman/`: importable Postman collection and environment that test the whole backend.
- `database/upgrade.sql`: brings an existing database up to date (MySQL Workbench friendly).
