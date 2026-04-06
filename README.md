<div align="center">

# Civic Connect

**Your City, Simplified.**

A real-time civic issue reporting and tracking platform that empowers citizens to report, track, and resolve local infrastructure problems — together.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Firebase](https://img.shields.io/badge/Firebase-12-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com)
[![Mapbox](https://img.shields.io/badge/Mapbox-GL-000000?logo=mapbox&logoColor=white)](https://www.mapbox.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

</div>

---

## Overview

Civic Connect bridges the gap between citizens and local authorities. Citizens can report infrastructure issues (potholes, broken streetlights, sanitation problems, etc.) with precise GPS-verified locations on an interactive map. Wardens validate and resolve issues, while the community engages through upvotes and discussions — creating accountability and transparency in civic governance.

## Features

### For Citizens
- **Report Issues** — Submit reports with title, description, category, and evidence photos
- **Interactive Map** — Pin the exact issue location by dragging a marker or clicking the map, with GPS verification and service area radius check
- **Upvote & Discuss** — Upvote issues to signal priority (one vote per user, toggleable) and participate in community discussions
- **Track Progress** — Follow issues from `Reported` → `Validated` → `Resolved` with real-time status updates
- **Civic Points** — Earn points for community participation

### For Wardens
- **Take Responsibility** — Claim and validate reported issues
- **Mark Resolved** — Close issues with resolution evidence
- **Role-Based Access** — Warden-only actions enforced at UI and Firestore security rule level

### Analytics & Insights
- **Live Dashboard** — Resolution rate, total issues, active contributors — all computed from real Firestore data
- **Analytics Page** — Status breakdown, category distribution, top reporters, most upvoted issues, and community engagement metrics
- **Issue Logs** — Filterable, sortable, searchable list of all issues with status badges

### Map & Location
- **Color-Coded Markers** — Issues are color-coded by category (Roads = Yellow, Sanitation = Green, Lighting = Purple, Parks = Cyan, Hazard = Red)
- **Category Legend** — On-map legend for quick reference
- **Radius Verification** — Ensures reported locations fall within the designated service area (5km radius)
- **Reverse Geocoding** — Automatically resolves pinned coordinates to a human-readable address

## Screenshots

| Login | Dashboard | Issue Logs |
|-------|-----------|------------|
| Google Sign-In with glassmorphism UI | Live stats overlay on interactive map | Filterable list with status pills |

| Report Issue | Issue Detail | Analytics |
|--------------|-------------|-----------|
| Map-based location picker with GPS | Full-screen view with comments & voting | Status breakdown, top reporters, engagement |

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, TypeScript 5.8, Vite 6 |
| **Styling** | Tailwind CSS 4, Glassmorphism design system |
| **Animations** | Motion (Framer Motion) |
| **Icons** | Lucide React |
| **Maps** | Mapbox GL JS (markers, geocoding, radius visualization) |
| **Auth** | Firebase Authentication (Google Sign-In) |
| **Database** | Cloud Firestore (real-time listeners) |
| **AI** | Google Gemini API (optional) |

## Project Structure

```
src/
├── components/
│   ├── Analytics.tsx        # Analytics dashboard with charts and metrics
│   ├── IssueDetail.tsx      # Full-screen issue viewer with comments/voting
│   ├── IssueLogs.tsx        # Filterable, sortable issue list
│   ├── Login.tsx            # Google Sign-In page
│   ├── MapView.tsx          # Mapbox map with color-coded markers & legend
│   ├── ReportIssue.tsx      # Issue form with map-based location picker
│   ├── Sidebar.tsx          # Navigation sidebar
│   └── TopBar.tsx           # Search bar and user info
├── context/
│   └── AuthContext.tsx       # Firebase auth state & user profile management
├── lib/
│   └── utils.ts             # Tailwind class merge utility
├── App.tsx                   # Root component with routing and layout
├── firebase.ts               # Firebase SDK initialization & helpers
├── types.ts                  # TypeScript interfaces
├── index.css                 # Global styles, theme variables, animations
└── main.tsx                  # React entry point
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)
- A [Mapbox](https://www.mapbox.com/) account (free tier works)
- A [Firebase](https://firebase.google.com/) project with Authentication and Firestore enabled

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/piyusharma4/Civic-Connect.git
   cd Civic-Connect
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   Create a `.env` file in the root directory:

   ```env
   MAPBOX_ACCESS_TOKEN="your_mapbox_token_here"
   GEMINI_API_KEY=""  # Optional, for AI features
   ```

4. **Configure Firebase**

   The Firebase config is in `firebase-applet-config.json`. Update it with your own Firebase project credentials if needed.

   Make sure to add `localhost` to your Firebase **Authorized Domains** under Authentication → Settings.

5. **Deploy Firestore security rules**

   ```bash
   firebase deploy --only firestore:rules
   ```

6. **Start the development server**

   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:3000`.

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | TypeScript type checking |
| `npm run clean` | Remove build artifacts |

## Firestore Data Model

### `/users/{userId}`

| Field | Type | Description |
|-------|------|-------------|
| `uid` | string | Firebase Auth UID |
| `displayName` | string | User's display name |
| `email` | string | User's email |
| `photoURL` | string | Profile photo URL |
| `role` | string | `citizen` \| `warden` \| `admin` |
| `civicPoints` | number | Accumulated civic points |

### `/issues/{issueId}`

| Field | Type | Description |
|-------|------|-------------|
| `title` | string | Issue title |
| `description` | string | Detailed description |
| `status` | string | `Reported` \| `Validated` \| `Resolved` \| `Hazard` |
| `category` | string | `Roads` \| `Sanitation` \| `Lighting` \| `Parks` |
| `location` | object | `{ lat, lng, address }` |
| `upvotes` | number | Vote count |
| `upvotedBy` | string[] | UIDs of users who upvoted |
| `author` | string | Reporter's display name |
| `authorUid` | string | Reporter's UID |
| `timestamp` | string | ISO 8601 timestamp |
| `imageUrl` | string | Evidence photo URL |
| `comments` | array | `[{ id, author, authorUid, text, timestamp }]` |
| `warden` | string | Assigned warden's name |
| `resolutionEvidence` | string | Resolution photo URL |

## Security

Firestore security rules enforce:
- Users can only read/write their own profile
- Any authenticated user can create issues
- Any authenticated user can upvote or comment
- Only wardens can update issue status
- Only admins can delete issues
- Field-level validation for all writes

## Roadmap

- [ ] Real image upload via Firebase Storage
- [ ] User profile page with activity history and points breakdown
- [ ] In-app notification system (upvotes, status changes, comments)
- [ ] Settings page (notification preferences, theme)
- [ ] Admin dashboard for user management and moderation
- [ ] Civic points leaderboard
- [ ] PWA support for mobile usage

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is open source and available under the [MIT License](LICENSE).

---

<div align="center">

**Built with purpose for smarter cities.**

</div>
