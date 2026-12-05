# Putting ExamPortal online

Recommended: one small cloud server (VPS, Ubuntu 22.04 or newer, 2 GB RAM or more) with a domain name and HTTPS.
Students open https://your-domain and take tests from anywhere. Only ports 22, 80 and 443 are open to the internet.

## 1. Server setup (once)
```bash
sudo apt update && sudo apt install -y openjdk-17-jre-headless mysql-server nginx certbot python3-certbot-nginx
sudo mysql -e "CREATE DATABASE exam_db CHARACTER SET utf8mb4; CREATE USER 'exam'@'localhost' IDENTIFIED BY 'CHANGE-ME'; GRANT ALL ON exam_db.* TO 'exam'@'localhost';"
mysql -u exam -p exam_db < database/schema.sql      # first install only
```

## 2. Build on your own computer and upload
```bash
cd backend && mvn clean package -DskipTests        # target/exam-1.0.0.jar
cd ../frontend && npm install && npm run build      # dist/
```
Upload the jar to `/opt/exam/` and the contents of `dist/` to `/var/www/exam/`.

## 3. Backend settings (`/opt/exam/.env`)
```
DB_URL=jdbc:mysql://localhost:3306/exam_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
DB_USERNAME=exam
DB_PASSWORD=your-database-password
JWT_SECRET=a-long-random-string-of-32-or-more-characters
DELETE_PASSKEY=choose-your-own
```
Run it as a service: `ExecStart=/usr/bin/java -jar /opt/exam/exam-1.0.0.jar` with `WorkingDirectory=/opt/exam` and `Restart=always`.

## 4. Nginx (`/etc/nginx/sites-available/exam`)
```
server {
  server_name your-domain;
  root /var/www/exam;
  client_max_body_size 20m;
  location /api/ { proxy_pass http://127.0.0.1:8080; proxy_set_header Host $host; }
  location / { try_files $uri /index.html; }
}
```
Then `sudo certbot --nginx -d your-domain` for HTTPS and `sudo ufw allow OpenSSH && sudo ufw allow "Nginx Full" && sudo ufw enable`.

## 5. Before the first real exam
- Change the sample passwords (admin@exam.com, user@exam.com), the JWT secret and the delete passkey.
- Do a trial with several friends on different networks, and a load test if you expect many students at once.
- Schedule a daily `mysqldump exam_db` backup, and take one right before each exam.
- Keep the server clock on automatic time sync (the test timer uses server time).
- HTTPS is required for the microphone (recording listening questions) to work.
- Fill in VITE_ORG_NAME and VITE_CONTACT_EMAIL in `frontend/.env` before building, and have the Privacy and Terms pages reviewed.

## Quick temporary option
For a short test with friends, run the app on your own computer and share it with a Cloudflare Tunnel or ngrok.
Your computer must stay on and connected for the whole test, so do not use this for real exams.
