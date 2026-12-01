<div align="center">

# 📱 WeGo Mobile

### Cross-Platform AI Travel Planner, Live Android GPS Navigation & Travel Journal

**Built with Expo SDK 57, React Native 0.86, TypeScript, and Mapbox — delivering AI-generated itineraries, interactive drag-and-drop schedules, turn-by-turn navigation, live weather, and photo journals with local capture.**

[![Expo](https://img.shields.io/badge/Expo-SDK%2057-000020?style=flat-square&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.86-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactnative.dev/)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Mapbox](https://img.shields.io/badge/Maps-Mapbox%20Native%20%2B%20Web-000000?style=flat-square&logo=mapbox&logoColor=white)](https://www.mapbox.com/)
[![Tests](https://img.shields.io/badge/Tests-595%2F595%20Passing-21B5C3?style=flat-square)](#-testing--quality)

**English** · [Tiếng Việt](./README.vi.md)

[Quick Start](#-quick-start) · [Visual Showcase](#-visual-showcase) · [Mobile Highlights](#-mobile-engineering-highlights) · [Architecture](#-architecture--state-ownership) · [Backend & Admin Repo](https://github.com/BuiTrungKien333/travel-system)

</div>

---

## 🚀 Quick Start

### Prerequisites

- **Git, Node.js and npm.** [CI](./.github/workflows/ci.yml) uses Node.js 22.
- **Connected mode only:** WeGo Backend running locally at `http://localhost:18081` (see [travel-system Quick Start](https://github.com/BuiTrungKien333/travel-system#-quick-start))
- For native mobile builds: **Android SDK** (Android) or **Xcode on macOS** (iOS)

### 1. Clone & Install

```bash
git clone https://github.com/BuiTrungKien333/travel-mobile-ui.git
cd travel-mobile-ui
npm ci
```

### 2. Configure Environment

If `.env` does not exist:

- **PowerShell:** `Copy-Item .env.example .env`
- **Bash:** `cp .env.example .env`

- **UI preview:** Set `EXPO_PUBLIC_UI_PREVIEW=true` to explore sample screens without a backend.
- **Connected mode:** Keep `EXPO_PUBLIC_UI_PREVIEW=false`, start the backend, seed demo data and sign in with the account in the backend Quick Start.

### 3. Run the App

Choose one platform. For an installed development build, `npm start` runs Metro on port `8081`.

```bash
# Expo Web (opens at http://localhost:8082)
npm run web

# Android Development Build (requires Android SDK & device/emulator)
npm run android

# iOS Development Build (macOS + Xcode)
npm run ios
```

> **Note:** Native Mapbox SDK and Google Sign-In require an **Expo Development Build** (`npm run android` / `npm run ios`); Expo Go does not bundle these native modules. See [docs/DEVICE-SETUP.md](./docs/DEVICE-SETUP.md) for LAN device testing.

---

## 📸 Visual Showcase

### 1. Authentication & Profile

|                             Sign In                             |                             Sign Up                              |                              Profile & Settings                               |
| :-------------------------------------------------------------: | :--------------------------------------------------------------: | :---------------------------------------------------------------------------: |
| <img src="./screenshots/login.jpg" alt="Sign In" width="210" /> | <img src="./screenshots/dangky.jpg" alt="Sign Up" width="210" /> | <img src="./screenshots/canhan.jpg" alt="Profile and Settings" width="210" /> |

### 2. Home Dashboard & Discovery

|                            Home Overview                             |                     Active Trip & Quick Actions                     |                             Destination Discovery                             |
| :------------------------------------------------------------------: | :-----------------------------------------------------------------: | :---------------------------------------------------------------------------: |
| <img src="./screenshots/home.jpg" alt="Home Overview" width="210" /> | <img src="./screenshots/home1.jpg" alt="Active Trip" width="210" /> | <img src="./screenshots/home2.jpg" alt="Destination Discovery" width="210" /> |

### 3. Weather Forecast & Trip Management

|                              Live Weather                               |                           Hourly & Daily Forecast                           |                                  My Trips List                                   |
| :---------------------------------------------------------------------: | :-------------------------------------------------------------------------: | :------------------------------------------------------------------------------: |
| <img src="./screenshots/thoitiet.jpg" alt="Live Weather" width="210" /> | <img src="./screenshots/thoitiet1.jpg" alt="Hourly Forecast" width="210" /> | <img src="./screenshots/danhsachchuyendi.jpg" alt="My Trips List" width="210" /> |

### 4. Itinerary Planning, Places & Held–Karp Optimization

|                               Day Itinerary & Map                                |                             Add Places to Day                             |                                 Place Details                                  |
| :------------------------------------------------------------------------------: | :-----------------------------------------------------------------------: | :----------------------------------------------------------------------------: |
| <img src="./screenshots/chitietlichtrinh.jpg" alt="Day Itinerary" width="210" /> | <img src="./screenshots/themdiadiem1.jpg" alt="Add Places" width="210" /> | <img src="./screenshots/chitietdiadiem.jpg" alt="Place Details" width="210" /> |

|                            Stop Sequence & Timeline                            |                             Drag-and-Drop Reorder                              |                           Held–Karp Optimization Preview                           |
| :----------------------------------------------------------------------------: | :----------------------------------------------------------------------------: | :--------------------------------------------------------------------------------: |
| <img src="./screenshots/thutuhanhtrinh.jpg" alt="Stop Sequence" width="210" /> | <img src="./screenshots/sapxep.jpg" alt="Drag-and-Drop Reorder" width="210" /> | <img src="./screenshots/toiuu.jpg" alt="Route Optimization Preview" width="210" /> |

### 5. AI RAG Itinerary Planner & Live GPS Navigation

|                               AI Itinerary Input                                |                          AI Draft Map Overview                           |                           AI Draft Timeline Details                            |                            Live GPS Navigation                            |
| :-----------------------------------------------------------------------------: | :----------------------------------------------------------------------: | :----------------------------------------------------------------------------: | :-----------------------------------------------------------------------: |
| <img src="./screenshots/nhapyeucau.png" alt="AI Itinerary Input" width="185" /> | <img src="./screenshots/goiy.jpg" alt="AI Draft Overview" width="185" /> | <img src="./screenshots/chitietgoiy.jpg" alt="AI Draft Details" width="185" /> | <img src="./screenshots/gps.jpg" alt="Live GPS Navigation" width="185" /> |

### 6. Quick Capture & Travel Memories

|                             Quick Capture Camera                              |                         Travel Journal & Albums                          |
| :---------------------------------------------------------------------------: | :----------------------------------------------------------------------: |
| <img src="./screenshots/camera.jpg" alt="Quick Capture Camera" width="210" /> | <img src="./screenshots/kyniem.jpg" alt="Travel Memories" width="210" /> |

---

## ⚡ Mobile Engineering Highlights

| Area                                           | Implementation Details                                                                                                                                                                                                 |
| :--------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **🗺️ Maps & GPS**                              | Mapbox renders maps and routes on native and Web. Turn-by-turn guidance currently runs on Android and uses Geoapify routing through the backend.                                                                       |
| **👆 Gesture-Driven Timeline & Route Preview** | Built with **Reanimated 4** and **Gesture Handler**: collapsible `35% / 80%` map-timeline split, drag-and-drop stop reordering, locked visited/pinned stop prefixes, and side-by-side Held–Karp optimization previews. |
| **🔐 Authentication & Sessions**               | Native stores refresh tokens in SecureStore. Web keeps tokens in memory, so reloading may require signing in again.                                                                                                    |
| **📸 Offline-First Capture & Memories**        | Integrates `expo-camera`, `expo-image-picker`, and `expo-image`; quick captures without an active trip queue locally in **"Save for Later" (`Xem sau`)** and sync to Cloudinary once attached.                         |
| **🎨 Design System & Localization**            | **Ocean Teal (`#21B5C3`)** semantic light/dark token architecture (`src/theme`), Roboto typography, safe-area & keyboard handling, and full **Vietnamese / English** i18n (`src/i18n`, Vietnamese default).            |

---

## 🏗️ Architecture & State Ownership

WeGo Mobile follows a strict **feature-first architecture** with clear separation of state layers so no value is duplicated across stores:

| Concern                       | Approved Tool                        | Ownership Rule                                                         |
| :---------------------------- | :----------------------------------- | :--------------------------------------------------------------------- |
| **Routing & Deep Links**      | `expo-router`                        | Thin route files in `src/app/`; route params validated at boundary     |
| **Server State & Caching**    | `@tanstack/react-query`              | All API queries/mutations via feature hooks; cancellation-aware        |
| **HTTP Transport**            | Shared `axios` client                | Centralized base URL, timeouts, JWT interceptors & error normalization |
| **Forms & Validation**        | `react-hook-form` + `zod`            | Forms own input values; Zod validates runtime boundaries               |
| **Cross-Screen Client State** | `zustand`                            | Small domain-focused slices; never duplicates React Query data         |
| **Sensitive Credentials**     | SecureStore on native, memory on Web | Native persists the refresh token. Web keeps tokens in memory.         |

---

## 🛠️ Tech Stack

| Layer                   | Technologies                                                                                                   |
| :---------------------- | :------------------------------------------------------------------------------------------------------------- |
| **Framework & Runtime** | Expo SDK 57, React Native 0.86, React 19.2, TypeScript 6.0 (strict)                                            |
| **Navigation & UI**     | Expo Router, Reanimated 4.5, Gesture Handler 2.32, `expo-image`, `react-native-safe-area-context`              |
| **Maps & Device APIs**  | `@rnmapbox/maps`, `mapbox-gl` (Web), `expo-location`, `expo-camera`, `expo-image-picker`, `expo-media-library` |
| **Data & Validation**   | TanStack React Query 5, Axios, Zustand 5, React Hook Form 7, Zod 4                                             |
| **Auth & Security**     | `expo-secure-store`, `react-native-nitro-google-signin`                                                        |

---

## 📁 Project Structure

```text
travel-mobile-ui/
├── src/
│   ├── app/                # Thin Expo Router routes & layouts
│   ├── components/         # Design-system primitives (ui/) & shared compositions (common/)
│   ├── features/           # Feature modules:
│   │   ├── access/         # Role & workspace access guards
│   │   ├── auth/           # Login, register, Google Sign-In & session recovery
│   │   ├── camera/         # Quick capture & media permissions
│   │   ├── home/           # Traveler dashboard, active trip & weather summary
│   │   ├── memories/       # Travel journal, albums & offline "Save for Later" queue
│   │   ├── navigation/     # Live turn-by-turn GPS & maneuver guidance
│   │   ├── trip/           # Trip CRUD, AI RAG planning, Held–Karp preview & timeline
│   │   └── weather/        # Hourly/daily Open-Meteo forecasts & preparation advice
│   ├── i18n/               # Vietnamese & English translations
│   ├── services/           # Shared Axios client & transport utilities
│   ├── store/              # Minimal cross-feature Zustand stores
│   └── theme/              # Ocean Teal (#21B5C3) semantic light/dark design tokens
├── tests/                  # Automated contract, state & UI logic test suites
├── scripts/                # Build helpers (patch-mapbox-web.cjs)
└── docs/                   # Device setup & preview guides
```

---

## 🧪 Testing & Quality

Tests run directly on Node.js (`--experimental-strip-types`) covering API contracts, auth concurrency races, map/navigation state machines, timeline gestures, weather boundaries, and memory upload flows.

```bash
# TypeScript strict type-check
npx tsc --noEmit

# Expo ESLint check
npm run lint

# Automated test suite
npm test
```

- **Last verified run (2026-12-01):** **595/595** tests passed with `npm test`.

---

## 📬 Related Repository & Contact

- **Backend & Admin Portal:** [BuiTrungKien333/travel-system](https://github.com/BuiTrungKien333/travel-system) (Spring Boot 4.1, PostgreSQL 17 + `pgvector`, Hybrid AI RAG, Next.js Admin)
- **Author:** Members of the N10 group for the WWW Programming (Java) course

---

## 📄 License

See [LICENSE](./LICENSE).
