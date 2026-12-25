# 🗂️ Portfolio Backend API

A robust **NestJS** backend for a multi-major portfolio platform, supporting users across IT, Journalism, Economics, and Design domains. Features JWT authentication, theme marketplace, cloud media storage, and role-based access control.

---

## 🚀 Tech Stack

| Layer | Technology |
|---|---|
| Framework | [NestJS](https://nestjs.com/) v11 |
| Language | TypeScript |
| ORM | Prisma v7 |
| Database | MySQL / MariaDB |
| Cache | Redis (Master/Slave) |
| Auth | JWT (RS256 – RSA key pair) |
| File Storage | Cloudinary |
| Email | Nodemailer (Gmail SMTP) |
| Docs | Swagger / OpenAPI |
| Container | Docker (multi-stage build) |

---

## 📁 Project Structure

```
src/
├── auth/           # JWT authentication, login, register, refresh token
├── users/          # User profile management
├── profile/        # Public portfolio profile
├── projects/       # Projects with images & tech stack
├── skills/         # Skills management
├── experiences/    # Work experience
├── certificates/   # Certifications
├── technology/     # Tech stack catalog (admin)
├── templates/      # Theme templates marketplace
├── journalist/     # Journalist-specific: articles
├── economics/      # Economics-specific: achievements & research
├── cloudinary/     # File upload (images, PDFs)
├── email/          # Email service (OTP, reset password)
├── redis/          # Redis caching layer
├── prisma/         # Prisma service
├── hash/           # Password hashing utilities
├── key/            # RSA key management
└── shared/         # Shared guards, interceptors, decorators
```

---

## 🗄️ Database Schema

The database has the following core models:

- **`users`** – Accounts with roles (`admin` / `user`) and majors (`it`, `journalist`, `designer`, `economics`, `other`)
- **`projects`** – Portfolio projects with images and tech stack links
- **`skills`** – User skills with level and category
- **`experiences`** – Work experience entries
- **`certificates`** – Certifications with credential URLs
- **`tech_stack`** – Global tech stack catalog
- **`theme_templates`** – Purchasable portfolio themes
- **`user_themes`** – Themes owned by a user
- **`user_portfolios`** – Active portfolio configuration per user
- **`transactions`** – Theme purchase transactions
- **`journalist_articles`** – Articles for Journalist major users
- **`business_achievements`** – Business achievements for Economics major users
- **`economic_research`** – Research reports for Economics major users

---

## ⚙️ Environment Variables

Create a `.env` file at the project root. **Never commit this file.**

```env
# Database
DB_HOST=your_db_host
DB_PORT=3306
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_NAME=PORTFOLIO
DATABASE_URL="mysql://USER:PASSWORD@HOST:PORT/DB_NAME?allowPublicKeyRetrieval=true&useSSL=false"

# JWT (RSA key pair paths)
JWT_PRIVATE_KEY_PATH=keys/private.key
JWT_PUBLIC_KEY_PATH=keys/public.key
JWT_REFRESH_PRIVATE_KEY_PATH=keys/refresh_private.key
JWT_REFRESH_PUBLIC_KEY_PATH=keys/refresh_public.key

# Email (Gmail SMTP)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# Cloudinary
COUDINARY_NAME=your_cloud_name
COUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Redis
DB_REDIS_MASTER=redis://:PASSWORD@HOST:6379
DB_REDIS_SLAVE=redis://:PASSWORD@HOST:6380
```

---

## 🔑 RSA Key Generation

This project uses **RS256 asymmetric JWT** signing. Generate key pairs before running:

```bash
# Access token keys
mkdir -p keys
openssl genrsa -out keys/private.key 2048
openssl rsa -in keys/private.key -pubout -out keys/public.key

# Refresh token keys
openssl genrsa -out keys/refresh_private.key 2048
openssl rsa -in keys/refresh_private.key -pubout -out keys/refresh_public.key
```

---

## 🛠️ Getting Started

### Prerequisites

- Node.js >= 22
- MySQL / MariaDB instance
- Redis instance
- Cloudinary account

### Installation

```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Push schema to database (dev)
npx prisma db push
```

### Running the App

```bash
# Development (watch mode)
npm run start:dev

# Production
npm run build
npm run start:prod
```

The server will start on **http://localhost:3000**

---

## 📖 API Documentation

Swagger UI is available at:

```
http://localhost:3000/swagger
```

All protected endpoints require a **Bearer token** in the `Authorization` header.

---

## 🔐 Authentication Flow

1. **Register** – `POST /auth/register`
2. **Login** – `POST /auth/login` → returns `access_token` (cookie) + `refresh_token` (cookie)
3. **Refresh** – `POST /auth/refresh` → rotates tokens using refresh token cookie
4. **Logout** – `POST /auth/logout`
5. **Forgot Password** – `POST /auth/forgot-password` → sends OTP via email
6. **Reset Password** – `POST /auth/reset-password`

---

## 🐳 Docker

### Build & Run

```bash
# Build image
docker build -t portfolio-backend .

# Run container
docker run -p 3000:3000 --env-file .env portfolio-backend
```

### Docker Compose (recommended)

```yaml
version: '3.8'
services:
  api:
    build: .
    ports:
      - "3000:3000"
    env_file:
      - .env
    depends_on:
      - db
      - redis

  db:
    image: mariadb:11
    environment:
      MYSQL_ROOT_PASSWORD: your_password
      MYSQL_DATABASE: PORTFOLIO
    ports:
      - "3306:3306"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
```

---

## 🧪 Testing

```bash
# Unit tests
npm run test

# Watch mode
npm run test:watch

# Coverage report
npm run test:cov

# E2E tests
npm run test:e2e
```

---

## 📦 Scripts

| Script | Description |
|---|---|
| `npm run start:dev` | Start in development (watch) mode |
| `npm run start:prod` | Start production build |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run lint` | Run ESLint with auto-fix |
| `npm run format` | Format code with Prettier |
| `npm run test` | Run unit tests |
| `npm run test:cov` | Run tests with coverage |

---

## 🩺 Monitoring

- `GET /health` checks MySQL, Redis and Keycloak. It answers 200 when all are up and 503 when one is down.
- Logs are plain text in a terminal and one JSON object per line when written to a file. They hold route patterns, never real URLs, query values or emails.
- `SLOW_QUERY_MS` (default 300) sets how long a query may take before it is logged.
- Memory use and request counts are logged every ten minutes.

---

## 👥 User Roles & Majors

### Roles
| Role | Description |
|---|---|
| `admin` | Full access, manage templates & tech stacks |
| `user` | Standard user, manage own portfolio |

### Majors
| Major | Extra Features |
|---|---|
| `it` | Projects, Skills, Tech Stack |
| `journalist` | Articles with publisher & category |
| `economics` | Business achievements & research reports |
| `designer` | Projects with visual focus |
| `other` | General portfolio |
