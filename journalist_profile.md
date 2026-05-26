# 📰 Journalist Portfolio Profile (Thông Tin Chi Tiết Nhà Báo)

Đây là tài liệu đặc tả cấu trúc dữ liệu và giao diện hiển thị toàn bộ thông tin của một **Nhà báo (Journalist)** dựa trên Schema Prisma hiện tại của hệ thống.

---

## 1. Thông Tin Cá Nhân (User Info & Profile)
*Thông tin cơ bản được lấy từ model `users` và `user_portfolios`.*

* **Ảnh đại diện (Avatar):** ![Avatar](https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=150&h=150&q=80) 
* **Họ và tên / Username:** `haidang712`
* **Email:** `haidang71214@gmail.com`
* **Chuyên ngành (Major):** `journalist` (Nhà báo / Truyền thông)
* **Vai trò hệ thống (Role):** `user`
* **Ngày tham gia:** `26/05/2026`
* **Tiêu đề Portfolio:** `Nhà Báo & Biên Tập Viên Thời Sự`
* **Giới thiệu bản thân (Bio):** 
  > *"Với hơn 5 năm kinh nghiệm trong ngành báo chí truyền thông, tôi chuyên sâu vào thể loại phóng sự điều tra và bình luận xã hội. Đam mê truyền tải những câu chuyện chân thực, khách quan và mang lại giá trị tích cực cho cộng đồng."*

---

## 2. Kỹ Năng Chuyên Môn (Skills)
*Thông tin từ model `skills` lọc theo user.*

| Tên kỹ năng | Mức độ thành thạo | Phân loại (Category) |
| :--- | :---: | :--- |
| **Phỏng vấn & Khai thác thông tin** | `95%` | Nghiệp vụ |
| **Viết phóng sự điều tra** | `90%` | Viết bài |
| **Biên tập bản tin & Sapo** | `85%` | Biên tập |
| **Chụp ảnh báo chí (Photojournalism)** | `80%` | Kỹ năng phụ trợ |
| **Sử dụng hệ thống CMS (WordPress)** | `75%` | Công cụ |

---

## 3. Kinh Nghiệm Làm Việc (Experiences)
*Thông tin từ model `experiences`.*

### 🏢 Báo Tuổi Trẻ
* **Vị trí:** Phóng viên thời sự & xã hội
* **Thời gian:** `01/02/2023` – *Hiện tại*
* **Mô tả công việc:**
  * Thực hiện các tuyến bài điều tra về các vấn đề dân sinh, môi trường và đô thị.
  * Phỏng vấn trực tiếp các chuyên gia, đại diện cơ quan chức năng.
  * Phối hợp với ban hình ảnh để xây dựng các tuyến bài E-magazine chất lượng cao.

### 🏢 Tạp chí Tri thức trực tuyến (Zing News)
* **Vị trí:** Cộng tác viên mảng Đời sống & Xã hội
* **Thời gian:** `01/06/2021` – `31/12/2022`
* **Mô tả công việc:**
  * Viết bài phân tích xu hướng giới trẻ, phóng sự ngắn.
  * Biên tập nội dung chuẩn SEO, tối ưu tiêu đề và Sapo thu hút độc giả.

---

## 4. Danh Sách Bài Báo Đã Xuất Bản (Journalist Articles)
*Thông tin đặc thù dành riêng cho nhà báo từ model `journalist_articles`.*

```json
// Cấu trúc dữ liệu mẫu trong DB
{
  "id": "a9b8c7d6-e5f4-3210-abcd-ef0123456789",
  "user_id": "user-uuid-12345",
  "title": "Hành trình giải cứu những dòng sông đang 'chết' tại đô thị lớn",
  "summary": "Phóng sự điều tra thực trạng ô nhiễm nguồn nước nghiêm trọng tại các kênh rạch TP.HCM và các giải pháp cấp bách từ chuyên gia.",
  "content_url": "https://tuoitre.vn/giai-cuu-cac-dong-song-do-thi",
  "publisher_name": "Báo Tuổi Trẻ",
  "category": "Môi trường & Đô thị",
  "published_at": "2026-04-15T00:00:00.000Z",
  "thumbnail_url": "https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=400",
  "tags": ["Điều tra", "Môi trường", "Đô thị"]
}
```

### 📰 Danh sách hiển thị trên Portfolio:

#### 1. Hành trình giải cứu những dòng sông đang 'chết' tại đô thị lớn
* **Tòa soạn:** Báo Tuổi Trẻ
* **Chuyên mục:** Môi trường & Đô thị
* **Ngày xuất bản:** `15/04/2026`
* **Tóm tắt (Sapo):** Phóng sự điều tra thực trạng ô nhiễm nguồn nước nghiêm trọng tại các kênh rạch TP.HCM và các giải pháp cấp bách từ chuyên gia.
* **Từ khóa / Thẻ:** `Điều tra`, `Môi trường`, `Đô thị`
* **Đọc bài viết:** [Xem bài viết gốc](https://tuoitre.vn/giai-cuu-cac-dong-song-do-thi)
* **Ảnh bài báo:**
  ![Thumbnail](https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=400&h=200&q=80)

#### 2. Chuyển đổi số trong báo chí truyền thông: Cơ hội hay thách thức?
* **Tòa soạn:** Tạp chí Tri thức trực tuyến
* **Chuyên mục:** Công nghệ & Truyền thông
* **Ngày xuất bản:** `10/01/2025`
* **Tóm tắt (Sapo):** Phân tích xu hướng ứng dụng AI trong phòng tin hiện đại và cách các nhà báo thích ứng với công nghệ mới.
* **Từ khóa / Thẻ:** `AI`, `Báo chí số`, `Công nghệ`
* **Đọc bài viết:** [Xem bài viết gốc](https://zingnews.vn/chuyen-doi-so-bao-chi)

---

## 5. Chứng Chỉ & Giải Thưởng (Certificates)
*Thông tin từ model `certificates`.*

* **Chứng chỉ:** **Báo chí Điều tra Nâng cao (Advanced Investigative Journalism)**
  * **Tổ chức cấp:** Hội Nhà báo Việt Nam
  * **Ngày cấp:** `15/08/2024`
  * **Mã số định danh:** `AJ-99281`
  * **Link xác thực:** [Xem chứng chỉ](https://vj.org.vn/verify/AJ-99281)
* **Giải thưởng:** **Giải Báo chí Thành phố xuất sắc 2025**
  * **Tổ chức cấp:** Ban Tuyên giáo Thành ủy
  * **Ngày cấp:** `21/06/2025`

---

## 6. Các Dự Án & Chiến Dịch Truyền Thông (Projects)
*Thông tin từ model `projects`.*

### 📁 Dự án: Podcast "Chuyện Nghề Báo"
* **Mô tả:** Dự án chuỗi podcast chia sẻ về hậu trường làm báo, những khó khăn hiểm nguy của phóng viên hiện trường.
* **Ảnh đại diện dự án:** ![Dự án](https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=200&h=100&q=80)
* **Link nghe thử (Demo URL):** [Nghe trên Spotify](https://spotify.com/chuyen-nghe-bao)
* **Mã nguồn (nếu có):** [GitHub FE](https://github.com/haidang71214/podcast-fe) | [GitHub BE](https://github.com/haidang71214/podcast-be)
* **Trạng thái:** `Active`
