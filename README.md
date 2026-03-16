# TRUQO Backend API

**Reputation Automation Platform for Local Businesses**

Node.js + Express + PostgreSQL backend for the TRUQO SaaS platform.

---

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your database credentials and API keys
```

### 3. Run database migrations
```bash
npm run migrate
```

### 4. Seed initial data (plans + super admin + demo business)
```bash
npm run seed
```

### 5. Start the server
```bash
npm run dev       # Development (with nodemon)
npm start         # Production
```

Server starts at: `http://localhost:5000`

---

## Docker Deployment

```bash
# Build and run all services
docker-compose up -d

# With pgAdmin (dev)
docker-compose --profile dev up -d

# Run migrations inside container
docker exec truqo_api node src/config/migrate.js
docker exec truqo_api node src/config/seed.js

# View logs
docker-compose logs -f api
```

---

## Default Credentials (after seed)

| Role        | Email               | Password          |
|-------------|---------------------|-------------------|
| Super Admin | admin@truqo.in      | Admin@Truqo2024!  |
| Demo Business | demo@truqo.in     | Demo@123!         |

---

## API Reference

All endpoints are prefixed with `/api`.

### Authentication

| Method | Endpoint                    | Auth | Description              |
|--------|-----------------------------|------|--------------------------|
| POST   | /auth/register              | ❌   | Register a new business  |
| POST   | /auth/login                 | ❌   | Login and get JWT token  |
| GET    | /auth/me                    | ✅   | Get current user profile |
| POST   | /auth/forgot-password       | ❌   | Send password reset email |
| POST   | /auth/reset-password        | ❌   | Reset password with token |
| PUT    | /auth/change-password       | ✅   | Change password          |

#### Register
```http
POST /api/auth/register
Content-Type: application/json

{
  "businessName": "SmileCare Dental Clinic",
  "ownerName": "Dr. Priya Mehta",
  "email": "priya@smilecare.in",
  "phone": "+91 9876543210",
  "category": "Dental Clinic",
  "address": "MG Road, Aurangabad",
  "city": "Aurangabad",
  "state": "Maharashtra",
  "googleReviewUrl": "https://g.page/r/your-review-link",
  "password": "SecurePass123"
}
```

#### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "priya@smilecare.in",
  "password": "SecurePass123"
}
```
**Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": "uuid", "name": "Dr. Priya Mehta", "role": "business" },
    "business": { "id": "uuid", "slug": "smilecare-dental", "planStatus": "trial" }
  }
}
```

---

### Business

> All routes require `Authorization: Bearer <token>`

| Method | Endpoint                      | Role         | Description               |
|--------|-------------------------------|--------------|---------------------------|
| GET    | /business/profile             | business     | Get business profile       |
| PUT    | /business/profile             | business     | Update business details    |
| GET    | /business/qr                  | business     | Get QR code (PNG + SVG)    |
| GET    | /business/dashboard           | business     | Dashboard metrics          |
| GET    | /business/admin/all           | super_admin  | List all businesses        |
| GET    | /business/admin/metrics       | super_admin  | Platform-wide metrics      |
| PATCH  | /business/admin/:id/toggle    | super_admin  | Activate/deactivate biz    |

---

### Feedback (QR Funnel)

#### Public endpoints (no auth)

```http
GET  /api/feedback/page/:slug
POST /api/feedback/submit/:slug
```

**Submit Feedback (Customer):**
```http
POST /api/feedback/submit/smilecare-dental
Content-Type: application/json

{
  "rating": 5,
  "feedbackText": "Great experience!",
  "contactName": "Rahul K.",
  "contactPhone": "+91 9876500001",
  "contactEmail": "rahul@gmail.com"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "feedbackId": "uuid",
    "isPositive": true,
    "redirectUrl": "https://g.page/r/your-google-review-link"
  },
  "message": "Thank you! Redirecting you to share on Google..."
}
```

#### Private endpoints (auth required)

| Method | Endpoint                      | Description             |
|--------|-------------------------------|-------------------------|
| GET    | /feedback                     | List all feedback        |
| GET    | /feedback/analytics           | Analytics & trends       |
| GET    | /feedback/:id                 | Get single feedback      |
| PATCH  | /feedback/:id/status          | Update feedback status   |

---

### Customers

| Method | Endpoint                          | Description              |
|--------|-----------------------------------|--------------------------|
| GET    | /customers                        | List customers (paginated)|
| POST   | /customers                        | Add customer manually    |
| PUT    | /customers/:id                    | Update customer          |
| DELETE | /customers/:id                    | Delete customer          |
| POST   | /customers/upload-csv             | Bulk import via CSV      |
| POST   | /customers/send-requests          | Send review requests     |
| GET    | /customers/request-history        | Request history log      |

**Send Review Requests:**
```http
POST /api/customers/send-requests
Authorization: Bearer <token>
Content-Type: application/json

{
  "customerIds": ["uuid1", "uuid2"],
  "channel": "whatsapp",
  "customMessage": "Hi {name}, thank you for visiting us! Please share your feedback."
}
```

**CSV Upload:**
```http
POST /api/customers/upload-csv
Authorization: Bearer <token>
Content-Type: multipart/form-data

file: customers.csv
```

CSV format:
```
name,phone,email,visit_date
Rahul Kumar,9876543210,rahul@gmail.com,2024-12-01
Priya Sharma,9876500002,priya@yahoo.com,2024-12-02
```

---

### AI Review Responses

| Method | Endpoint                   | Description                   |
|--------|----------------------------|-------------------------------|
| POST   | /ai/generate-response      | Generate AI response to review |
| GET    | /ai/history                | Past AI responses              |
| GET    | /ai/usage                  | Monthly usage stats            |

```http
POST /api/ai/generate-response
Authorization: Bearer <token>
Content-Type: application/json

{
  "reviewText": "The doctor was very thorough but the wait was too long.",
  "tone": "professional"
}
```
Tone options: `professional` | `friendly` | `empathetic`

---

### Subscriptions

| Method | Endpoint                       | Auth | Description              |
|--------|--------------------------------|------|--------------------------|
| GET    | /subscriptions/plans           | ❌   | Get all plans            |
| GET    | /subscriptions/current         | ✅   | Current plan + usage     |
| POST   | /subscriptions/create-order    | ✅   | Create Razorpay order    |
| POST   | /subscriptions/verify-payment  | ✅   | Verify & activate plan   |
| DELETE | /subscriptions/cancel          | ✅   | Cancel subscription      |

---

## Project Structure

```
truqo-backend/
├── src/
│   ├── config/
│   │   ├── database.js        # PostgreSQL pool
│   │   ├── migrate.js         # Database migrations (run once)
│   │   └── seed.js            # Seed plans + admin + demo data
│   ├── controllers/
│   │   ├── auth.controller.js        # Register, login, password
│   │   ├── business.controller.js    # Profile, QR, dashboard
│   │   ├── feedback.controller.js    # QR funnel, analytics
│   │   ├── customer.controller.js    # CRUD, CSV, messaging
│   │   ├── ai.controller.js          # OpenAI integration
│   │   └── subscription.controller.js # Plans, Razorpay
│   ├── middleware/
│   │   ├── auth.js            # JWT verification, role checks
│   │   ├── index.js           # Rate limiters, error handler
│   │   └── upload.js          # Multer CSV/image upload
│   ├── routes/
│   │   ├── index.js           # Master router
│   │   ├── auth.routes.js
│   │   ├── business.routes.js
│   │   ├── feedback.routes.js
│   │   ├── customer.routes.js
│   │   ├── ai.routes.js
│   │   └── subscription.routes.js
│   ├── services/
│   │   ├── email.service.js   # Nodemailer / SMTP
│   │   └── messaging.service.js # WhatsApp + SMS
│   ├── utils/
│   │   ├── logger.js          # Winston logger
│   │   ├── response.js        # Standard API responses
│   │   └── helpers.js         # Slug, pagination, sanitize
│   └── server.js              # Express app entry point
├── uploads/                   # CSV / image uploads (gitignored)
├── logs/                      # Winston log files (gitignored)
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Database Schema

```
subscription_plans   — Starter / Growth / Premium plans
businesses           — Multi-tenant business accounts
users                — Business owners + super admins
customers            — Customer database per business
feedback             — QR funnel ratings + private feedback
review_requests      — WhatsApp/SMS/Email outreach log
subscriptions        — Billing records per business
ai_responses         — AI response generation log
```

---

## Security

- **Passwords**: bcrypt with 12 salt rounds
- **Auth**: JWT (HS256), 7-day expiry, verified on every request
- **Rate limiting**: 100 req/15min global, 10 req/15min auth, 5 req/1min AI
- **Input validation**: express-validator on all inputs
- **Multi-tenancy**: every DB query scoped to `business_id`
- **CORS**: explicit allowlist
- **Helmet**: standard HTTP security headers
- **Plan guards**: active plan required for premium actions

---

## AWS Deployment (Elastic Beanstalk)

```bash
# Install EB CLI
pip install awsebcli

# Initialise
eb init truqo-api --region ap-south-1

# Create environment with RDS PostgreSQL
eb create truqo-production \
  --database.engine postgres \
  --database.version 14 \
  --database.instance db.t3.micro

# Set environment variables
eb setenv NODE_ENV=production JWT_SECRET=... OPENAI_API_KEY=...

# Deploy
eb deploy
```

---

## Vercel Deployment (Serverless)

Add `vercel.json`:
```json
{
  "version": 2,
  "builds": [{ "src": "src/server.js", "use": "@vercel/node" }],
  "routes": [{ "src": "/(.*)", "dest": "src/server.js" }]
}
```

```bash
npm i -g vercel
vercel --prod
```
Set environment variables in the Vercel dashboard.

---

## Environment Variables Summary

| Variable | Required | Description |
|----------|----------|-------------|
| DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD | ✅ | PostgreSQL connection |
| JWT_SECRET | ✅ | Secret key for JWT signing |
| OPENAI_API_KEY | ✅ | For AI review responses |
| SMTP_HOST/PORT/USER/PASS | ✅ | Email sending |
| GUPSHUP_API_KEY | WhatsApp | For WhatsApp messaging |
| FAST2SMS_API_KEY | SMS | For SMS sending |
| RAZORPAY_KEY_ID/SECRET | Payments | For billing |
| APP_BASE_URL | ✅ | Used in QR code links |
| FRONTEND_URL | ✅ | CORS origin |
