<div align="center">

# 📱 WeGo Mobile

### Ứng dụng Lập kế hoạch Du lịch AI, Dẫn đường GPS & Nhật ký Hành trình Đa nền tảng

**Phát triển với Expo SDK 57, React Native 0.86, TypeScript và Mapbox — hỗ trợ gợi ý lịch trình bằng AI RAG, kéo-thả lịch trình trực quan, dẫn đường GPS theo thời gian thực, dự báo thời tiết và nhật ký ảnh hoạt động cả khi ngoại tuyến.**

[![Expo](https://img.shields.io/badge/Expo-SDK%2057-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.86-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactnative.dev/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Mapbox](https://img.shields.io/badge/Maps-Mapbox%20Native%20%2B%20Web-000000?style=flat-square&logo=mapbox&logoColor=white)](https://www.mapbox.com/)
[![Tests](https://img.shields.io/badge/Tests-595%2F595%20Passing-21B5C3?style=flat-square)](#-kiểm-thử--chất-lượng)

[English](./README.md) · **Tiếng Việt**

[Chạy nhanh](#-chạy-nhanh) · [Hình ảnh ứng dụng](#-hình-ảnh-ứng-dụng) · [Điểm nhấn kỹ thuật](#-điểm-nhấn-kỹ-thuật-mobile) · [Kiến trúc](#-kiến-trúc--quản-lý-trạng-thái) · [Repo Backend & Admin](https://github.com/BuiTrungKien333/travel-system)

</div>

---

## 🚀 Chạy nhanh

### Yêu cầu môi trường

- **Git, Node.js và npm.** [CI](./.github/workflows/ci.yml) dùng Node.js 22.
- **Chỉ khi dùng dữ liệu thật:** Backend WeGo chạy local tại `http://localhost:18081` (xem [hướng dẫn chạy Backend](https://github.com/BuiTrungKien333/travel-system/blob/main/README.vi.md#-chạy-nhanh))
- Với bản native: **Android SDK** (Android) hoặc **Xcode trên macOS** (iOS)

### 1. Clone & Cài đặt phụ thuộc

```bash
git clone https://github.com/BuiTrungKien333/travel-mobile-ui.git
cd travel-mobile-ui
npm ci
```

### 2. Cấu hình biến môi trường

Chỉ khi chưa có `.env`:

- **PowerShell:** `Copy-Item .env.example .env`
- **Bash:** `cp .env.example .env`

- **Xem giao diện mẫu:** Đặt `EXPO_PUBLIC_UI_PREVIEW=true` để mở màn hình mẫu mà không cần backend.
- **Dữ liệu thật:** Giữ `EXPO_PUBLIC_UI_PREVIEW=false`, khởi động backend, nạp dữ liệu demo và đăng nhập bằng tài khoản được ghi trong Quick Start backend.

### 3. Khởi chạy ứng dụng

Chọn một nền tảng. Nếu đã cài development build, dùng `npm start` để mở Metro trên cổng `8081`.

```bash
# Expo Web (mở tại http://localhost:8082)
npm run web

# Android Development Build (cần Android SDK & thiết bị/emulator)
npm run android

# iOS Development Build (macOS + Xcode)
npm run ios
```

> **Lưu ý:** Mapbox native SDK và Google Sign-In yêu cầu **Expo Development Build** (`npm run android` / `npm run ios`); Expo Go không chứa sẵn các module native này. Xem thêm [docs/DEVICE-SETUP.md](./docs/DEVICE-SETUP.md) để chạy trên điện thoại qua mạng LAN.

---

## 📸 Hình ảnh ứng dụng

### 1. Xác thực & Hồ sơ cá nhân

|                             Đăng nhập                             |                             Đăng ký tài khoản                              |                              Cá nhân & Cài đặt                              |
| :---------------------------------------------------------------: | :------------------------------------------------------------------------: | :-------------------------------------------------------------------------: |
| <img src="./screenshots/login.jpg" alt="Đăng nhập" width="210" /> | <img src="./screenshots/dangky.jpg" alt="Đăng ký tài khoản" width="210" /> | <img src="./screenshots/canhan.jpg" alt="Cá nhân và Cài đặt" width="210" /> |

### 2. Trang chủ & Khám phá điểm đến

|                       Tổng quan Trang chủ                        |                             Hành trình đang diễn ra                             |                             Khám phá điểm đến                             |
| :--------------------------------------------------------------: | :-----------------------------------------------------------------------------: | :-----------------------------------------------------------------------: |
| <img src="./screenshots/home.jpg" alt="Trang chủ" width="210" /> | <img src="./screenshots/home1.jpg" alt="Hành trình đang diễn ra" width="210" /> | <img src="./screenshots/home2.jpg" alt="Khám phá điểm đến" width="210" /> |

### 3. Dự báo thời tiết & Quản lý chuyến đi

|                              Thời tiết hiện tại                               |                         Dự báo theo giờ & theo ngày                          |                                  Danh sách chuyến đi                                   |
| :---------------------------------------------------------------------------: | :--------------------------------------------------------------------------: | :------------------------------------------------------------------------------------: |
| <img src="./screenshots/thoitiet.jpg" alt="Thời tiết hiện tại" width="210" /> | <img src="./screenshots/thoitiet1.jpg" alt="Dự báo thời tiết" width="210" /> | <img src="./screenshots/danhsachchuyendi.jpg" alt="Danh sách chuyến đi" width="210" /> |

### 4. Lập lịch trình, Địa điểm & Tối ưu lộ trình Held–Karp

|                                Chi tiết lịch trình ngày                                |                            Thêm địa điểm vào lịch                            |                                 Chi tiết địa điểm                                  |
| :------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: |
| <img src="./screenshots/chitietlichtrinh.jpg" alt="Chi tiết lịch trình" width="210" /> | <img src="./screenshots/themdiadiem1.jpg" alt="Thêm địa điểm" width="210" /> | <img src="./screenshots/chitietdiadiem.jpg" alt="Chi tiết địa điểm" width="210" /> |

|                                 Thứ tự hành trình                                  |                        Kéo-thả sắp xếp điểm dừng                         |                             Xem trước tối ưu lộ trình                             |
| :--------------------------------------------------------------------------------: | :----------------------------------------------------------------------: | :-------------------------------------------------------------------------------: |
| <img src="./screenshots/thutuhanhtrinh.jpg" alt="Thứ tự hành trình" width="210" /> | <img src="./screenshots/sapxep.jpg" alt="Kéo-thả sắp xếp" width="210" /> | <img src="./screenshots/toiuu.jpg" alt="Xem trước tối ưu lộ trình" width="210" /> |

### 5. AI RAG Gợi ý lịch trình & Dẫn đường GPS trực tiếp

|                               Nhập yêu cầu AI                                |                             Bản nháp AI & Bản đồ                             |                                Chi tiết lịch trình AI                                |                            Dẫn đường GPS                            |
| :--------------------------------------------------------------------------: | :--------------------------------------------------------------------------: | :----------------------------------------------------------------------------------: | :-----------------------------------------------------------------: |
| <img src="./screenshots/nhapyeucau.png" alt="Nhập yêu cầu AI" width="185" /> | <img src="./screenshots/goiy.jpg" alt="Bản nháp AI và Bản đồ" width="185" /> | <img src="./screenshots/chitietgoiy.jpg" alt="Chi tiết lịch trình AI" width="185" /> | <img src="./screenshots/gps.jpg" alt="Dẫn đường GPS" width="185" /> |

### 6. Chụp ảnh nhanh & Nhật ký kỷ niệm

|                         Chụp ảnh nhanh (Camera)                         |                         Nhật ký & Album kỷ niệm                          |
| :---------------------------------------------------------------------: | :----------------------------------------------------------------------: |
| <img src="./screenshots/camera.jpg" alt="Chụp ảnh nhanh" width="210" /> | <img src="./screenshots/kyniem.jpg" alt="Nhật ký kỷ niệm" width="210" /> |

---

## ⚡ Điểm nhấn kỹ thuật Mobile

| Hạng mục                                              | Hiện thực kỹ thuật                                                                                                                                                                                                         |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **🗺️ Bản đồ & GPS**                                   | Mapbox hiển thị bản đồ và tuyến đường trên native và Web. Dẫn đường từng chặng hiện chạy trên Android với tuyến Geoapify qua backend.                                                                                      |
| **👆 Lịch trình tương tác cử chỉ & Xem trước tối ưu** | Xây dựng bằng **Reanimated 4** và **Gesture Handler**: chia màn hình bản đồ/lịch trình co giãn `35% / 80%`, kéo-thả sắp xếp điểm dừng, khóa cố định các điểm đã ghé/ghim và so sánh trực quan phương án tối ưu Held–Karp.  |
| **🔐 Xác thực & phiên đăng nhập**                     | Native lưu refresh token bằng SecureStore. Web giữ token trong bộ nhớ nên tải lại trang có thể cần đăng nhập lại.                                                                                                          |
| **📸 Chụp ảnh Offline-First & Nhật ký kỷ niệm**       | Tích hợp `expo-camera`, `expo-image-picker` và `expo-image`; ảnh chụp nhanh chưa gắn chuyến được lưu tạm cục bộ trong mục **Xem sau** và đồng bộ lên Cloudinary khi gắn chuyến.                                            |
| **🎨 Hệ thống thiết kế & Đa ngôn ngữ**                | Bộ token ngữ nghĩa sáng/tối theo nhận diện **Ocean Teal (`#21B5C3`)** (`src/theme`), phông chữ Roboto, xử lý safe-area & bàn phím chuẩn chỉnh, hỗ trợ đầy đủ **Tiếng Việt / Tiếng Anh** (`src/i18n`, mặc định Tiếng Việt). |

---

## 🏗️ Kiến trúc & Quản lý trạng thái

WeGo Mobile áp dụng kiến trúc **feature-first** nghiêm ngặt, phân tách rõ trách nhiệm từng lớp trạng thái để tránh trùng lặp dữ liệu:

| Lớp chức năng                    | Công nghệ chuẩn                          | Quy tắc sở hữu                                                    |
| :------------------------------- | :--------------------------------------- | :---------------------------------------------------------------- |
| **Điều hướng & Deep Link**       | `expo-router`                            | Route mỏng trong `src/app/`; kiểm tra tham số route ngay tại biên |
| **Trạng thái máy chủ**           | `@tanstack/react-query`                  | Toàn bộ query/mutation qua feature hooks; hỗ trợ hủy yêu cầu      |
| **Giao tiếp HTTP**               | `axios` client dùng chung                | Tập trung base URL, timeout, JWT interceptor & chuẩn hóa lỗi      |
| **Biểu mẫu & Xác thực**          | `react-hook-form` + `zod`                | Form quản lý giá trị nhập; Zod xác thực dữ liệu tại biên runtime  |
| **Trạng thái UI xuyên màn hình** | `zustand`                                | Store nhỏ theo miền nghiệp vụ; không sao chép dữ liệu React Query |
| **Dữ liệu nhạy cảm**             | SecureStore trên native, bộ nhớ trên Web | Native lưu refresh token. Web giữ token trong bộ nhớ.             |

---

## 🛠️ Công nghệ sử dụng

| Tầng                       | Công nghệ                                                                                                      |
| :------------------------- | :------------------------------------------------------------------------------------------------------------- |
| **Framework & Runtime**    | Expo SDK 57, React Native 0.86, React 19.2, TypeScript 6.0 (strict)                                            |
| **Điều hướng & Giao diện** | Expo Router, Reanimated 4.5, Gesture Handler 2.32, `expo-image`, `react-native-safe-area-context`              |
| **Bản đồ & Phần cứng**     | `@rnmapbox/maps`, `mapbox-gl` (Web), `expo-location`, `expo-camera`, `expo-image-picker`, `expo-media-library` |
| **Dữ liệu & Biểu mẫu**     | TanStack React Query 5, Axios, Zustand 5, React Hook Form 7, Zod 4                                             |
| **Xác thực & Bảo mật**     | `expo-secure-store`, `react-native-nitro-google-signin`                                                        |

---

## 📁 Cấu trúc mã nguồn

```text
travel-mobile-ui/
├── src/
│   ├── app/                # Route và layout mỏng của Expo Router
│   ├── components/         # Primitive Design System (ui/) & thành phần tái sử dụng (common/)
│   ├── features/           # Các mô-đun nghiệp vụ:
│   │   ├── access/         # Bảo vệ quyền truy cập workspace & vai trò
│   │   ├── auth/           # Đăng nhập, đăng ký, Google Sign-In & khôi phục phiên
│   │   ├── camera/         # Chụp ảnh nhanh & quản lý quyền thiết bị
│   │   ├── home/           # Màn hình chính, chuyến đi đang diễn ra & tóm tắt thời tiết
│   │   ├── memories/       # Nhật ký hành trình, album & hàng đợi ngoại tuyến "Xem sau"
│   │   ├── navigation/     # Dẫn đường GPS từng chặng & hướng dẫn rẽ
│   │   ├── trip/           # Quản lý chuyến đi, AI RAG, xem trước Held–Karp & lịch trình
│   │   └── weather/        # Dự báo Open-Meteo theo giờ/ngày & khuyến nghị chuẩn bị
│   ├── i18n/               # Bản dịch Tiếng Việt & Tiếng Anh
│   ├── services/           # Axios client dùng chung & tầng vận chuyển
│   ├── store/              # Zustand store gọn theo miền
│   └── theme/              # Token thiết kế sáng/tối Ocean Teal (#21B5C3)
├── tests/                  # Bộ kiểm thử hợp đồng API, trạng thái & logic UI
├── scripts/                # Script hỗ trợ build (patch-mapbox-web.cjs)
└── docs/                   # Hướng dẫn cài đặt thiết bị & chế độ xem trước
```

---

## 🧪 Kiểm thử & Chất lượng

Bộ kiểm thử chạy trực tiếp bằng Node.js (`--experimental-strip-types`), bao phủ hợp đồng API, xử lý đồng thời xác thực, máy trạng thái bản đồ/dẫn đường, cử chỉ lịch trình, biên dữ liệu thời tiết và luồng tải ảnh kỷ niệm.

```bash
# Kiểm tra kiểu TypeScript strict
npx tsc --noEmit

# Kiểm tra ESLint theo chuẩn Expo
npm run lint

# Chạy toàn bộ bộ kiểm thử tự động
npm test
```

- **Kết quả kiểm chứng gần nhất (01/12/2026):** **595/595** ca đạt với `npm test`.

---

## 📬 Repository liên quan & Liên hệ

- **Backend & Cổng quản trị:** [BuiTrungKien333/travel-system](https://github.com/BuiTrungKien333/travel-system) (Spring Boot 4.1, PostgreSQL 17 + `pgvector`, AI RAG lai, Next.js Admin)
- **Tác giả:** Các thành viên N10 môn Lập trình WWW (Java)

---

## 📄 Giấy phép

Xem [LICENSE](./LICENSE).
