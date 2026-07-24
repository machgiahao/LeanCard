# LeanCard - Project & Product Requirements (PRD)

## 1. Project Overview
LeanCard is a multi-user, SaaS-style flashcard and language learning application. 
- **Core Philosophy:** Distraction-free learning, keyboard-first navigation, and optimized Spaced Repetition/Fair Distribution algorithms.
- **Tech Stack:** Next.js App Router (Frontend), NestJS (Backend), MongoDB with Mongoose (Database).

## 2. Database Schema (MongoDB)
Data isolation is strictly enforced. Every folder and flashcard must have a `userId` field to separate user data.

- **Users Collection:** `_id`, `email`, `password` (bcrypt), `name`, `createdAt`.
- **Folders Collection (Adjacency List):** Represents both Categories and Word Lists (Leaf nodes).
  - Fields: `_id`, `userId`, `name`, `description` (for leaf nodes UI), `parentId` (references another folder, `null` if root).
- **Flashcards Collection (Polymorphic):**
  - Fields: `_id`, `userId`, `folderId` (references the parent list).
  - `type`: 'vocabulary' | 'grammar' | 'concept'.
  - `title`, `content`.
  - `metadata`: JSON object containing `ipa`, `pos`, `formula`, `example` (array of objects with `text` and `blankText`).
  - Learning Status: `status` ('learning' | 'mastered'), `viewCount` (Number, default 0), `failCount` (Number, default 0), `lastReviewed` (Date).

## 3. Core Features & Business Logic
- **Authentication:** JWT-based login and registration. Split-screen UI layout.
- **Tree View Management:** A unified tree structure for folders. NestJS uses `$graphLookup` to query deeply nested folders recursively.
- **Review Mode (Fair Distribution Algorithm):**
  - When reviewing a folder, the backend recursively fetches all flashcards inside it and its subfolders.
  - Filters cards by `status = 'learning'`.
  - Sorts them strictly by `viewCount ASC` to ensure cards seen less frequently appear first.
- **Study & Quiz Variations:**
  - Standard Flip Mode.
  - Smart Quiz: Multiple Choice (A,B,C,D), Fill in the Blank (using `blankText`), and Listening Dictation.
- **Audio:** No audio files are stored on the backend. Frontend uses the native `Web Speech API` to read words aloud.

## 4. UI/UX & Interaction Guidelines
- **Color Palette & Theme:** Light mode. Primary Blue (`blue-600`), light gray backgrounds (`gray-50`), white cards.
- **Layout:** 
  - Standard pages: Fixed Left Sidebar (`w-64`) with a recursive tree view. 
  - Study/Quiz pages: Distraction-free (No sidebar, centered constrained container).
- **Gamification:** Dashboard must include a GitHub-style activity heatmap (shades of blue) and tracking for "Current Streak" (🔥).
- **Keyboard-First Shortcuts:**
  - `[Space]`: Flip Card.
  - `[Enter]` / `[Right Arrow]`: Next Card.
  - `[M]` / `[Up Arrow]`: Mark as Mastered (changes status).
  - `[1, 2, 3, 4]`: Select Multiple Choice answers.