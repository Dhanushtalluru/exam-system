# ExamPortal Frontend (React + Vite)
Requires Node 18+ and the backend running at http://localhost:8080.
```bash
cd frontend
npm install        # once, installs dependencies
npm run dev        # starts http://localhost:5173
```
API address is set in `frontend/.env` (`VITE_API_URL=/api` (proxied to http://localhost:8080 by vite.config.js)). Restart `npm run dev` after editing it.
Logins: admin@exam.com / Admin@123 · user@exam.com / User@123