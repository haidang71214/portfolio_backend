# 🔐 Auth API Documentation

> **Base URL:** `https://api.lawoh.click/auth`  
> **Content-Type:** `application/json` (trừ Register dùng `multipart/form-data`)

---

## 1. 🔑 Login

**Endpoint:** `POST /auth/login`  
**Auth required:** ❌ Không cần  

### Request Body (JSON)

```json
{
  "username": "user@example.com",
  "password": "yourpassword"
}
```

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `username` | `string` | ✅ | Email đã dùng để đăng ký |
| `password` | `string` | ✅ | Mật khẩu của tài khoản |

### Response — Thành công `200 OK`

```json
{
  "message": "Logged in successfully",
  "statusCode": 200,
  "data": {
    "accessToken": "eyJhbGciOiJSUzI1NiJ9...",
    "refreshToken": "eyJhbGciOiJIUzUxMiJ9...",
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "username": "haidang712",
      "email": "user@example.com",
      "images_url": "https://res.cloudinary.com/.../avatar.jpg",
      "role": "user",
      "major": "journalist",
      "created_at": "2026-05-26T07:00:00.000Z"
    }
  }
}
```

> **Lưu ý quan trọng:**  
> - `accessToken` do Keycloak cấp, thời hạn theo cấu hình realm (mặc định 5 phút). Hết hạn thì gọi `POST /auth/extend-token` (gửi kèm cookie) để lấy `data.accessToken` mới.
> - `refreshToken` được server **tự động set vào HttpOnly Cookie** (`refreshToken`) — FE không cần xử lý thủ công, trình duyệt tự gửi kèm.

### Response — Lỗi

| HTTP Code | Trường hợp | Message |
| :--- | :--- | :--- |
| `401 Unauthorized` | Sai email hoặc mật khẩu | `"Email hoặc mật khẩu không đúng"` |

---

## 2. 📝 Register

**Endpoint:** `POST /auth/register`  
**Auth required:** ❌ Không cần  
**Content-Type:** `multipart/form-data` (vì có upload ảnh)

### Request Body (multipart/form-data)

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `username` | `string` | ✅ | Tối đa 20 ký tự |
| `email` | `string` | ✅ | Tối đa 100 ký tự, phải đúng định dạng email |
| `pass` | `string` | ✅ | Tối thiểu 6 ký tự, tối đa 100 ký tự |
| `major` | `enum` | ✅ | Một trong: `it` \| `journalist` \| `designer` \| `economics` \| `other` |
| `role` | `enum` | ✅ | Một trong: `admin` \| `user` (thông thường luôn gửi `user`) |
| `images` | `file` | ❌ | File ảnh avatar (PNG, JPG...) — nếu không gửi thì `images_url` sẽ là `null` |

> **Lưu ý:** Trường `images` là file binary upload. Sau khi upload, backend tự upload lên Cloudinary và lưu URL vào `images_url`. FE không cần gửi URL ảnh thủ công.

```js
// Ví dụ gửi bằng FormData (JavaScript/TypeScript)
const formData = new FormData();
formData.append("username", "haidang712");
formData.append("email", "user@example.com");
formData.append("pass", "matkhau123");
formData.append("major", "journalist");
formData.append("role", "user");
formData.append("images", fileInput.files[0]); // optional
```

### Response — Thành công `200 OK`

```json
{
  "result": {
    "data": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "username": "haidang712",
      "email": "user@example.com",
      "images_url": "https://res.cloudinary.com/.../avatar.jpg",
      "role": "user",
      "major": "journalist",
      "created_at": "2026-05-26T07:00:00.000Z"
    }
  }
}
```

> **Lưu ý:** Trường `pass` (mật khẩu) **không bao giờ trả về** trong response.

### Response — Lỗi

| HTTP Code | Trường hợp | Message |
| :--- | :--- | :--- |
| `409 Conflict` | Email đã có người dùng | `"Email này đang được sử dụng"` |
| `400 Bad Request` | Dữ liệu không hợp lệ (sai enum, thiếu trường...) | Validation error từ class-validator |

---

## 3. 📧 Forgot Password

Quy trình gồm **2 bước**: Gửi email → Reset mật khẩu.

---

### Bước 1: Gửi mã reset qua email

**Endpoint:** `POST /auth/forgotPass`  
**Auth required:** ❌ Không cần  

#### Request Body (JSON)

```json
{
  "email": "user@example.com"
}
```

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `email` | `string` | ✅ | Email của tài khoản cần lấy lại mật khẩu |

#### Response — Thành công `200 OK`

```json
{
  "message": "Gửi mail thành công rồi nha!"
}
```

> Backend sẽ gửi một **mã reset 7 ký tự** (VD: `a3f9b12`) vào email người dùng.  
> FE cần có một form để người dùng điền mã đó vào ở bước tiếp theo.

#### Response — Lỗi

| HTTP Code | Trường hợp | Message |
| :--- | :--- | :--- |
| `400 Bad Request` | Email không tồn tại | `"Không tim thấy user"` |

---

### Bước 2: Reset mật khẩu bằng mã đã nhận

**Endpoint:** `POST /auth/reset-pass`  
**Auth required:** ❌ Không cần  

#### Request Body (JSON)

```json
{
  "email": "user@example.com",
  "resetToken": "a3f9b12",
  "newPassWord": "matkhaumoi123"
}
```

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :---: | :--- |
| `email` | `string` | ✅ | Email của tài khoản cần reset |
| `resetToken` | `string` | ✅ | Mã 7 ký tự nhận được qua email |
| `newPassWord` | `string` | ✅ | Mật khẩu mới — tối thiểu **6 ký tự** |

> ⚠️ Chú ý tên trường là **`newPassWord`** (chữ W hoa) — phải gửi đúng tên này.

#### Response — Thành công `200 OK`

```json
{
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "haidang712",
    "email": "user@example.com",
    "images_url": "https://res.cloudinary.com/.../avatar.jpg",
    "role": "user",
    "major": "journalist",
    "created_at": "2026-05-26T07:00:00.000Z",
    "refresh_token": null,
    "resetToken": null
  }
}
```

#### Response — Lỗi

| HTTP Code | Trường hợp | Message |
| :--- | :--- | :--- |
| `404 Not Found` | Email không tồn tại | `"Không tìm thấy yser"` |
| `400 Bad Request` | Sai `resetToken` hoặc sai `email` | `"Sai resetToken"` |

---

## 4. 🚪 Logout

**Endpoint:** `POST /auth/logout`  
**Auth required:** ✅ **Bearer Token** (Access Token trong header)  

### Request Header

```
Authorization: Bearer eyJhbGciOiJSUzI1NiJ9...
```

### Request Body
Không cần gửi body.

### Response — Thành công `200 OK`

```json
{
  "result": {
    "message": "logout success"
  }
}
```

---

## 5. 🔄 Extend Token (Refresh Access Token)

**Endpoint:** `POST /auth/extend-token`  
**Auth required:** ❌ Không cần header — nhưng cần **Cookie `refreshToken`** được trình duyệt tự gửi kèm.

### Request
Không cần body. Trình duyệt tự gửi Cookie `refreshToken` kèm theo request (đã được set ở bước Login).

> **FE cần chú ý:** Phải gửi request với `credentials: 'include'` (fetch) hoặc `withCredentials: true` (axios) để cookie được đính kèm.

```js
// Ví dụ với fetch
await fetch("https://api.lawoh.click/auth/extend-token", {
  method: "POST",
  credentials: "include", // ← Bắt buộc để gửi cookie
});
```

### Response — Thành công `200 OK`

```json
{
  "accessToken": "eyJhbGciOiJSUzI1NiJ9..."
}
```

> Backend sẽ:
> 1. Cấp **Access Token mới** (trả về trong body)
> 2. Tạo **Refresh Token mới** và set lại Cookie (Token Rotation)
> 3. FE lấy `accessToken` từ response và lưu lại thay thế token cũ

### Response — Lỗi

| HTTP Code | Trường hợp | Message |
| :--- | :--- | :--- |
| `401 Unauthorized` | Không có cookie / token hết hạn / token đã bị xoá | `"Token expired or invalid"` hoặc `"No refresh token"` |

---

## 📋 Tóm tắt nhanh

| Endpoint | Method | Auth | Content-Type |
| :--- | :---: | :---: | :--- |
| `/auth/login` | `POST` | ❌ | `application/json` |
| `/auth/register` | `POST` | ❌ | `multipart/form-data` |
| `/auth/forgotPass` | `POST` | ❌ | `application/json` |
| `/auth/reset-pass` | `POST` | ❌ | `application/json` |
| `/auth/logout` | `POST` | ✅ Bearer | `application/json` |
| `/auth/extend-token` | `POST` | 🍪 Cookie | `application/json` |

## 🔑 Giá trị Enum hợp lệ

### `major` (Ngành nghề)
| Giá trị | Ý nghĩa |
| :--- | :--- |
| `it` | Công nghệ thông tin |
| `journalist` | Nhà báo / Truyền thông |
| `designer` | Thiết kế |
| `economics` | Kinh tế |
| `other` | Khác |

### `role` (Vai trò)
| Giá trị | Ý nghĩa |
| :--- | :--- |
| `user` | Người dùng thông thường |
| `admin` | Quản trị viên |
