# 🚀 Deployment Guide

This guide covers deploying the VisionMeet application to production.

## ☁️ Option 1: Deploy to Heroku + MongoDB Atlas

### Prerequisites
- Heroku account (free tier available)
- MongoDB Atlas account (free tier available)
- Git installed
- Heroku CLI installed

### Step 1: MongoDB Atlas Setup

1. Go to https://www.mongodb.com/cloud/atlas/register
2. Create account and login
3. Create free cluster
4. Create database user with password
5. Whitelist all IPs (0.0.0.0/0 for testing)
6. Get connection string: `mongodb+srv://username:password@cluster.mongodb.net/visionmeet`

### Step 2: Backend Deployment

```bash
# Create Heroku app
heroku create your-app-name-backend

# Set environment variables
heroku config:set MONGODB_URI="mongodb+srv://username:password@cluster.mongodb.net/visionmeet"
heroku config:set JWT_SECRET="your-super-secret-key"
heroku config:set CLIENT_URL="https://your-frontend-url.com"
heroku config:set NODE_ENV="production"

# Deploy
git subtree push --prefix backend heroku main

# View logs
heroku logs --tail
```

### Step 3: Frontend Deployment

1. Update `frontend/package.json` homepage:
```json
"homepage": "https://your-app-name.vercel.app"
```

2. Update API URL in `frontend/src/services/api.js`:
```javascript
const API_URL = process.env.REACT_APP_API_URL || 'https://your-backend.herokuapp.com';
```

3. Deploy to Vercel:
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
cd frontend
vercel
```

---

## ☁️ Option 2: Deploy to Railway + MongoDB Atlas

### Step 1: Create Railway Project

1. Go to https://railway.app
2. Create new project
3. Add Node.js service
4. Connect GitHub repo

### Step 2: Configure Environment

In Railway dashboard:
```
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/db
JWT_SECRET=your-secret
CLIENT_URL=https://your-frontend.vercel.app
NODE_ENV=production
PORT=5000
```

### Step 3: Deploy

```bash
# Push to GitHub
git push origin main

# Railway auto-deploys from GitHub
```

---

## ☁️ Option 3: Deploy to AWS EC2 + MongoDB Atlas

### Prerequisites
- AWS account
- EC2 instance (t2.micro free tier)
- Security group with ports 80, 443, 5000 open

### Step 1: Setup EC2 Instance

```bash
# SSH into EC2
ssh -i your-key.pem ec2-user@your-instance-ip

# Update system
sudo yum update -y

# Install Node.js
curl -sL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install nodejs -y

# Install PM2 (process manager)
sudo npm install -g pm2

# Clone your repo
git clone https://github.com/your-username/visionmeet.git
cd visionmeet/backend
```

### Step 2: Install Dependencies

```bash
npm install --production
```

### Step 3: Create .env File

```bash
nano .env
```

Add:
```env
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/db
JWT_SECRET=your-secret-key
CLIENT_URL=https://your-frontend.com
NODE_ENV=production
```

### Step 4: Start with PM2

```bash
pm2 start server.js --name "visionmeet"
pm2 save
pm2 startup
```

### Step 5: Setup Nginx Reverse Proxy

```bash
sudo amazon-linux-extras install nginx1 -y
sudo systemctl start nginx

# Edit config
sudo nano /etc/nginx/conf.d/visionmeet.conf
```

Add:
```nginx
server {
  listen 80;
  server_name your-domain.com;

  location / {
    proxy_pass http://localhost:5000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
  }
}
```

### Step 6: Install SSL Certificate

```bash
sudo yum install certbot python3-certbot-nginx -y
sudo certbot --nginx -d your-domain.com
```

---

## 🛡️ Production Security Checklist

- [ ] Change JWT_SECRET to strong random key
- [ ] Change ENCRYPTION_KEY to 32-byte random key
- [ ] Enable MongoDB authentication
- [ ] Use HTTPS/SSL certificates
- [ ] Set NODE_ENV=production
- [ ] Enable CORS only for your domain
- [ ] Use strong database passwords
- [ ] Regular backups of MongoDB
- [ ] Monitor server logs
- [ ] Update dependencies regularly
- [ ] Use environment variables for secrets
- [ ] Enable rate limiting
- [ ] Setup monitoring/alerts

---

## 📈 Performance Optimization

### Backend
```javascript
// Enable compression
app.use(compression());

// Add caching headers
app.use((req, res, next) => {
  res.set('Cache-Control', 'public, max-age=3600');
  next();
});

// Database indexing
userSchema.index({ email: 1 });
roomSchema.index({ roomId: 1 });
```

### Frontend
```bash
# Build optimized production bundle
npm run build

# This creates optimized/minified files in build/ folder
```

### WebRTC
- Use appropriate bitrate limits
- Implement adaptive bitrate streaming
- Close connections properly
- Monitor bandwidth usage

---

## 🔄 Scaling Considerations

### For 1000+ Users

1. **Database Scaling**
   - MongoDB sharding
   - Database replication
   - Read replicas

2. **WebRTC Scaling**
   - SFU (Selective Forwarding Unit) instead of Mesh
   - TURN servers for P2P
   - Bandwidth optimization

3. **Socket.io Scaling**
   - Redis adapter for multiple instances
   - Load balancing with sticky sessions
   - Connection pooling

4. **Frontend Optimization**
   - CDN for static assets
   - Code splitting
   - Lazy loading

Example Redis adapter:
```javascript
const redis = require('socket.io-redis');
io.adapter(redis({ host: 'localhost', port: 6379 }));
```

---

## 📊 Monitoring & Logging

### Backend Logging
```bash
# Install Winston or Morgan
npm install winston morgan

# Setup in server.js
const winston = require('winston');
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});
```

### Monitoring Services
- **New Relic**: APM and monitoring
- **Datadog**: Infrastructure monitoring
- **Sentry**: Error tracking
- **PagerDuty**: Incident management

---

## 🔄 CI/CD Pipeline

### GitHub Actions Example

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Deploy Backend
        run: |
          cd backend
          npm install
          npm test
          
      - name: Deploy Frontend
        run: |
          cd frontend
          npm install
          npm run build
          
      - name: Push to Heroku
        uses: AkhileshNS/heroku-deploy@v3.12.12
        with:
          heroku_api_key: ${{ secrets.HEROKU_API_KEY }}
          heroku_app_name: "your-app-name"
          heroku_email: "your-email@example.com"
```

---

## 🆘 Troubleshooting Deployment

### App Crashes on Startup
```bash
# Check logs
heroku logs --tail
railway logs

# Common issues:
# 1. Missing environment variables
# 2. Database connection failed
# 3. Port already in use
```

### High Memory Usage
```bash
# Monitor memory
pm2 monit

# Increase Node memory
NODE_OPTIONS="--max-old-space-size=2048" node server.js
```

### Database Connection Timeout
```bash
# Increase connection timeout
mongoose.connect(url, {
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000
})
```

---

## 📋 Maintenance

### Regular Tasks
- [ ] Monitor server resources
- [ ] Update dependencies monthly
- [ ] Review security logs weekly
- [ ] Backup database daily
- [ ] Test disaster recovery monthly

### Dependency Updates
```bash
# Check for updates
npm outdated

# Update security patches
npm audit fix

# Update all packages (test first!)
npm update
```

---

## 💰 Cost Estimate (Monthly)

| Service | Free Tier | Paid |
|---------|-----------|------|
| Heroku Backend | ❌ | ~$7/month |
| MongoDB Atlas | ✅ 512MB | ~$9/month |
| Vercel Frontend | ✅ | ~$0-20/month |
| Bandwidth | Included | Included |
| **Total** | N/A | ~$16-27/month |

---

## 📞 Support

For deployment issues:
1. Check service documentation
2. Review server logs
3. Test locally first
4. Check GitHub issues
5. Deploy again with correct config

---

**Deploy with confidence! 🚀**
