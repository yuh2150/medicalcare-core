# Medical Care API - Authentication Module

## 🚀 Tổng quan

Module Authentication hoàn chỉnh cho ứng dụng Medical Care sử dụng NestJS + TypeScript + MongoDB với các tính năng:

- ✅ Đăng ký tài khoản (Register)
- ✅ Đăng nhập (Login)
- ✅ Refresh Token
- ✅ Đăng xuất (Logout)
- ✅ Bảo vệ routes với JWT
- ✅ Phân quyền theo Role (Admin, Doctor, Customer)
- ✅ Middleware Authentication
- ✅ Swagger Documentation

## 🛠️ Cài đặt và Chạy

### 1. Cài đặt dependencies

```bash
npm install
```

### 2. Cấu hình môi trường

Tạo `.env` từ `.env.example` và cung cấp secrets qua secret manager trong production:

```env
# Database
MONGO_URI=mongodb://localhost:27017/medicalcare
REDIS_URL=redis://localhost:6379

# JWT Secrets
JWT_ACCESS_SECRET=your_access_secret_key_change_this_in_production
JWT_REFRESH_SECRET=your_refresh_secret_key_change_this_in_production

# JWT Expiry
JWT_ACCESS_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d

# App Config
PORT=3000
CORS_ORIGINS=https://app.example.com
TRUST_PROXY_HOPS=1
REQUEST_BODY_LIMIT=1mb
NODE_ENV=development
```

Không đưa secrets thật vào source control. Production yêu cầu JWT secrets khác nhau, tối thiểu 32 ký tự, cùng `MONGO_URI`, `REDIS_URL` và CORS allowlist.

### 3. Khởi động MongoDB

Đảm bảo MongoDB đang chạy trên cổng 27017 hoặc cập nhật `MONGO_URI` trong `.env`.

### 4. Chạy ứng dụng

```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

## 📚 API Documentation

Swagger UI chỉ bật mặc định ngoài production. Trong production, chỉ bật khi `ENABLE_SWAGGER=true` và bảo vệ bằng network policy/gateway.

## 🔐 API Endpoints

### Authentication Routes

#### 1. Đăng ký (Register)

```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "a-strong-password-with-12-or-more-characters",
  "avatar": "avatar_url"  // optional
}
```

**Response:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "64f123456789abcdef123456",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "customer",
    "avatar": "avatar_url"
  }
}
```

#### 2. Đăng nhập (Login)

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:** Giống như Register

#### 3. Refresh Token

```http
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### 4. Đăng xuất (Logout)

```http
POST /api/v1/auth/logout
Authorization: Bearer <access_token>
```

**Response:**

```json
{
  "message": "Logged out successfully"
}
```

#### 5. Lấy thông tin profile

```http
GET /api/v1/auth/profile
Authorization: Bearer <access_token>
```

**Response:**

```json
{
  "id": "64f123456789abcdef123456",
  "name": "John Doe",
  "email": "john@example.com",
  "role": "customer",
  "avatar": "avatar_url"
}
```

#### 6. Admin only endpoint (Ví dụ)

```http
GET /api/v1/auth/admin-only
Authorization: Bearer <access_token>
```

_Chỉ user có role 'admin' mới truy cập được_

## 🛡️ Bảo mật

### JWT Authentication

- **Access Token**: Hết hạn sau 1 giờ
- **Refresh Token**: Hết hạn sau 7 ngày
- Refresh token được lưu trong database

### Password Security

- Mật khẩu được hash bằng bcryptjs với salt rounds = 12
- Mật khẩu không bao giờ được trả về trong response

### Authorization

- Sử dụng Guards để bảo vệ routes
- Phân quyền theo role: admin, doctor, customer
- Middleware authentication tự động

## 🏗️ Cấu trúc code

```
src/
├── modules/auth/
│   ├── dto/                    # Data Transfer Objects
│   │   ├── login.dto.ts
│   │   ├── register.dto.ts
│   │   └── refresh-token.dto.ts
│   ├── guards/                 # Authentication Guards
│   │   └── jwt-auth.guard.ts
│   ├── interfaces/             # TypeScript interfaces
│   │   └── auth.interface.ts
│   ├── middleware/             # Custom middleware
│   │   └── auth.middleware.ts
│   ├── schemas/                # MongoDB schemas
│   │   └── user.schema.ts
│   ├── strategies/             # Passport strategies
│   │   └── jwt.strategy.ts
│   ├── auth.controller.ts      # REST API controller
│   ├── auth.service.ts         # Business logic
│   └── auth.module.ts          # Module definition
├── utils/
│   ├── hash.ts                 # Password hashing utilities
│   └── jwt.service.ts          # JWT utilities service
├── config/
│   └── database.config.ts      # Database configuration
├── decorators/
│   ├── get-user.decorator.ts   # Custom parameter decorator
│   └── roles.decorator.ts      # Roles metadata decorator
├── guards/
│   └── roles.guard.ts          # Role-based authorization guard
├── filters/
│   └── global-exception.filter.ts  # Global error handling
└── main.ts                     # Application entry point
```

## 📝 Sử dụng trong code

### Bảo vệ route với Authentication

```typescript
@UseGuards(JwtAuthGuard)
@Get('protected')
async protectedRoute(@GetUser() user: any) {
  return { message: 'This is protected', user };
}
```

### Bảo vệ route với Role-based Authorization

```typescript
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Get('admin-only')
async adminOnly(@GetUser() user: any) {
  return { message: 'Admin only data', user };
}
```

### Lấy thông tin user hiện tại

```typescript
// Lấy toàn bộ user object
async someMethod(@GetUser() user: any) {
  console.log(user); // { id, email, name, role, avatar }
}

// Lấy chỉ ID
async someMethod(@GetUser('id') userId: string) {
  console.log(userId); // "64f123456789abcdef123456"
}
```

## 🧪 Testing

### Test với cURL

#### Đăng ký:

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "phone": "+84901234567",
    "password": "password123456"
  }'
```

#### Đăng nhập:

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

#### Truy cập route bảo vệ:

```bash
curl -X GET http://localhost:3000/api/v1/auth/profile \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

## 🚨 Lưu ý quan trọng

1. **Production Security**:
   - Thay đổi JWT secrets
   - Sử dụng HTTPS
   - Cấu hình CORS đúng cách
   - Giới hạn rate limiting

2. **Database**:
   - Đảm bảo MongoDB connection string đúng
   - Tạo indexes cho performance tốt hơn

3. **Environment Variables**:
   - Không commit file `.env` vào git
   - Sử dụng environment-specific configs

## 🎯 Tính năng mở rộng (Optional)

- [ ] Email verification cho đăng ký
- [ ] Forgot password functionality
- [ ] Rate limiting cho login attempts
- [ ] Session management
- [ ] Social authentication (Google, Facebook)
- [ ] Two-factor authentication (2FA)

## 🐛 Troubleshooting

**Lỗi kết nối MongoDB:**

- Kiểm tra MongoDB có đang chạy không
- Kiểm tra connection string trong `.env`

**JWT Token errors:**

- Kiểm tra JWT secrets trong `.env`
- Đảm bảo token được gửi đúng format: `Bearer <token>`

**Validation errors:**

- Kiểm tra format email và độ dài password
- Xem chi tiết lỗi trong response

---

🎉 **Chúc bạn code vui vẻ với Medical Care API!**
