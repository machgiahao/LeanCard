# LeanCard — System Architecture

## 1. Overview

LeanCard is a multi-user flashcard and language-learning SaaS built as a **Turborepo monorepo** with a clear separation between the presentation layer (Next.js) and the domain/data layer (NestJS + MongoDB). This document describes how the codebase is organized, how data flows through the system, and the key architectural decisions behind the recursive folder tree, the review algorithm, and the auth/session model.

**Tech stack**

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), React, TailwindCSS |
| Backend | NestJS (Node.js, TypeScript) |
| Database | MongoDB + Mongoose |
| Validation & Types | Zod (single source of truth), `nestjs-zod` on the backend, `react-hook-form` + `@hookform/resolvers/zod` on the frontend |
| Auth | JWT (access + refresh token) |
| Monorepo tooling | Turborepo + pnpm workspaces |
| Audio | Browser-native `Web Speech API` (no backend audio storage) |

---

## 2. Monorepo Structure

```
leancard/
├── apps/
│   ├── web/                 # Next.js frontend
│   └── api/                 # NestJS backend
├── packages/
│   ├── validators/            # Shared Zod schemas — source of truth for both
│   │                           # request/response validation AND TS types
│   ├── ui/                     # Shared UI primitives (buttons, inputs, modal)
│   ├── eslint-config/
│   └── tsconfig/
├── turbo.json
└── package.json
```

Rationale: `web` and `api` never import each other directly. They communicate exclusively over HTTP (REST). The only code they share is **`packages/validators`** (Zod schemas + inferred types) and, optionally, pure UI components — never business logic, and **never Mongoose models/schemas** on the frontend.

> **Why `packages/validators` replaces a plain `packages/types` package:** a Zod schema is both a runtime validator and (via `z.infer<>`) a TypeScript type in one definition. Keeping validation rules and types in two separate places (e.g. `class-validator` DTOs on the backend + hand-written interfaces in a shared package) risks the two drifting out of sync. With Zod as the single source of truth, the same schema validates the Next.js form, validates the NestJS request body, and supplies the TS type on both sides — one change, one place.

---

## 3. Backend Architecture (`apps/api`)

### 3.1 Module structure

NestJS modules mirror the domain, not the database collections 1:1 — `folders` and `flashcards` are separate modules but `review` is its own module because the "Fair Distribution" logic is a distinct business capability, not CRUD.

```
apps/api/src/
├── modules/
│   ├── auth/
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── strategies/
│   │   │   ├── jwt.strategy.ts
│   │   │   └── jwt-refresh.strategy.ts
│   │   ├── guards/
│   │   │   └── jwt-auth.guard.ts
│   │   └── dto/
│   │       ├── login.dto.ts          # extends createZodDto(loginSchema)
│   │       └── register.dto.ts       # extends createZodDto(registerSchema)
│   │
│   ├── users/
│   │   ├── users.controller.ts
│   │   ├── users.service.ts
│   │   ├── schemas/user.schema.ts    # Mongoose schema — backend/DB only
│   │   └── dto/
│   │
│   ├── folders/
│   │   ├── folders.controller.ts
│   │   ├── folders.service.ts        # $graphLookup tree queries live here
│   │   ├── schemas/folder.schema.ts  # Mongoose schema — backend/DB only
│   │   └── dto/
│   │
│   ├── flashcards/
│   │   ├── flashcards.controller.ts
│   │   ├── flashcards.service.ts
│   │   ├── schemas/flashcard.schema.ts  # Mongoose schema — backend/DB only
│   │   └── dto/
│   │
│   ├── review/
│   │   ├── review.controller.ts
│   │   ├── review.service.ts         # Fair Distribution algorithm
│   │   └── dto/
│   │
│   └── stats/
│       ├── stats.controller.ts
│       ├── stats.service.ts          # streaks, heatmap aggregation
│       └── dto/
│
├── common/
│   ├── decorators/
│   │   └── current-user.decorator.ts
│   ├── filters/
│   │   └── http-exception.filter.ts
│   ├── guards/
│   │   └── ownership.guard.ts        # enforces userId scoping
│   ├── interceptors/
│   │   └── response.interceptor.ts   # wraps responses in ApiResponse<T>
│   └── pipes/
│       └── (ZodValidationPipe registered globally in main.ts — see §8)
│
├── config/
│   ├── database.config.ts
│   └── env.validation.ts
│
├── app.module.ts
└── main.ts
```

**DTO convention:** every DTO in `apps/api/src/**/dto/` is a thin wrapper around a shared Zod schema, not a hand-written `class-validator` class:

```typescript
// apps/api/src/modules/users/dto/create-user.dto.ts
import { createZodDto } from 'nestjs-zod';
import { createUserSchema } from '@repo/validators';

export class CreateUserDto extends createZodDto(createUserSchema) {}
```

This keeps the validation *rules* in `packages/validators` and only the Nest-specific plumbing (`createZodDto`) in `apps/api`.

### 3.2 Data isolation strategy

Every collection that stores user data (`folders`, `flashcards`) carries a `userId` field. Data isolation is enforced at **two layers**, not one:

1. **Service layer**: every query in `folders.service.ts` / `flashcards.service.ts` includes `userId` in the Mongoose filter — never trust a document `_id` alone.
2. **Guard layer**: `OwnershipGuard` (or a service-level check before mutation) re-verifies that the resource's `userId` matches `CurrentUser().id` before any update/delete, closing the gap where an attacker guesses another user's document `_id`.

```typescript
// Anti-pattern (insecure)
await this.folderModel.findByIdAndUpdate(id, dto);

// Correct pattern
await this.folderModel.findOneAndUpdate(
  { _id: id, userId: currentUser.id },
  dto,
);
```

### 3.3 Database schema (Mongoose) — backend-only, deliberately separate from `packages/validators`

Mongoose schemas live exclusively in `apps/api/src/modules/**/schemas/` and are **never** imported by `apps/web` or placed in a shared package. Two reasons drive this split:

- **Shape mismatch is intentional.** The Mongoose document, the API input (`CreateXxxDto`), and the API response (`Xxx`) are three different shapes on purpose — e.g. `User` in Mongo has `password` (bcrypt hash, `select: false`), but neither the create-input Zod schema nor the response Zod schema ever includes it. Merging the two schema types would risk leaking DB-only fields through the API.
- **Runtime incompatibility.** Mongoose depends on the `mongodb` Node.js driver and cannot run in a browser bundle. If Mongoose schemas lived in a shared package, `apps/web` would either fail to build or needlessly bundle server-only code. Zod has no such restriction, which is exactly why Zod schemas — and only Zod schemas — are shared.

```typescript
// apps/api/src/modules/users/schemas/user.schema.ts
@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true }) email: string;
  @Prop({ required: true, select: false }) password: string; // bcrypt hash
  @Prop({ required: true }) name: string;
}
```

**`Folder`** (adjacency list — represents both categories and leaf word-lists)
```typescript
@Schema({ timestamps: true })
export class Folder {
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true }) name: string;
  @Prop() description?: string; // used for leaf-node card UI
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null, index: true })
  parentId: string | null;
}
```

**`Flashcard`** (polymorphic by `type`)
```typescript
export type CardExample = { text: string; blankText: string };

export interface CardMetadata {
  ipa?: string;
  pos?: string;       // part of speech (vocabulary)
  formula?: string;   // grammar
  example?: CardExample[];
}

@Schema({ timestamps: true })
export class Flashcard {
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ required: true, index: true }) folderId: string;
  @Prop({ required: true, enum: ['vocabulary', 'grammar', 'concept'] }) type: string;
  @Prop({ required: true }) title: string;
  @Prop({ required: true }) content: string;
  @Prop({ type: Object }) metadata: CardMetadata;

  @Prop({ enum: ['learning', 'mastered'], default: 'learning', index: true })
  status: string;
  @Prop({ default: 0 }) viewCount: number;
  @Prop({ default: 0 }) failCount: number;
  @Prop() lastReviewed?: Date;
}
```

**Recommended compound indexes**
```typescript
FlashcardSchema.index({ userId: 1, folderId: 1, status: 1 });
FlashcardSchema.index({ userId: 1, folderId: 1, status: 1, viewCount: 1 }); // review query
FolderSchema.index({ userId: 1, parentId: 1 });
```
The second flashcard index directly supports the review-sort query (`status = 'learning'` filtered, `viewCount ASC` sorted) so MongoDB can satisfy it without an in-memory sort.

### 3.4 Recursive folder tree (`$graphLookup`)

`FoldersService.getTree(userId, rootId?)` uses a single aggregation instead of N+1 recursive queries:

```typescript
this.folderModel.aggregate([
  { $match: { userId, parentId: rootId ?? null } },
  {
    $graphLookup: {
      from: 'folders',
      startWith: '$_id',
      connectFromField: '_id',
      connectToField: 'parentId',
      as: 'descendants',
      restrictSearchWithMatch: { userId },
    },
  },
]);
```

The service then reshapes the flat `descendants` array into a nested tree in application code (a flat-to-nested reducer keyed by `parentId`), because building the nested shape inside the aggregation pipeline is unnecessarily complex for a tree of this depth.

### 3.5 Review Mode — Fair Distribution Algorithm

`ReviewService.getReviewQueue(userId, folderId)`:

1. Resolve `folderId` + all descendant folder IDs via the same `$graphLookup` used for the tree view.
2. Query `Flashcard` where `userId`, `folderId ∈ [folderId, ...descendantIds]`, `status = 'learning'`.
3. Sort by `viewCount ASC` (ties broken by `lastReviewed ASC`, oldest-reviewed-first, so stale cards resurface before recently-seen ones).
4. Return the ordered queue to the frontend; the frontend advances through it locally to avoid a round-trip per card.
5. On each answer, `PATCH /flashcards/:id/review` increments `viewCount` (+`failCount` on miss), updates `lastReviewed`, and flips `status` to `mastered` when triggered via `[M]` / correct-streak logic on the frontend.

This is intentionally **not** a spaced-repetition interval scheduler (no SM-2/Leitner box); it is a simpler "starve the neglected cards" fairness queue, matching the PRD's stated algorithm name.

### 3.6 API surface (indicative)

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Issue access + refresh JWT |
| POST | `/auth/refresh` | Rotate access token |
| GET | `/folders/tree` | Full recursive tree for sidebar |
| POST | `/folders` | Create folder/list |
| PATCH | `/folders/:id` | Rename/move (change `parentId`) |
| DELETE | `/folders/:id` | Cascade-delete folder + descendant folders + cards |
| GET | `/folders/:id/cards` | Cards belonging directly to a leaf list |
| POST | `/flashcards` | Create card |
| PATCH | `/flashcards/:id` | Edit card |
| GET | `/review/:folderId` | Fair-distribution queue for a folder subtree |
| PATCH | `/flashcards/:id/review` | Record a review outcome |
| GET | `/stats/heatmap` | Activity heatmap data |
| GET | `/stats/streak` | Current streak count |

Every response is normalized by a global `ResponseInterceptor` into `ApiResponse<T>` (see §5), and every error into `ApiErrorResponse` via a global exception filter.

---

## 4. Frontend Architecture (`apps/web`)

```
apps/web/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx        # split-screen layout
│   ├── (dashboard)/
│   │   ├── layout.tsx                # fixed left sidebar (w-64) + tree
│   │   ├── page.tsx                  # dashboard: heatmap + streak
│   │   └── folders/[folderId]/page.tsx
│   ├── (study)/
│   │   ├── layout.tsx                # NO sidebar, centered container
│   │   ├── review/[folderId]/page.tsx
│   │   └── quiz/[folderId]/page.tsx
│   └── layout.tsx                    # root layout
│
├── components/
│   ├── sidebar/
│   │   ├── folder-tree.tsx           # recursive client component
│   │   └── folder-tree-node.tsx
│   ├── study/
│   │   ├── flip-card.tsx
│   │   ├── quiz-multiple-choice.tsx
│   │   ├── quiz-fill-blank.tsx
│   │   └── quiz-listening.tsx
│   ├── dashboard/
│   │   ├── activity-heatmap.tsx
│   │   └── streak-badge.tsx
│   ├── forms/
│   │   ├── login-form.tsx            # react-hook-form + zodResolver(loginSchema)
│   │   ├── create-folder-form.tsx    # zodResolver(createFolderSchema)
│   │   └── create-flashcard-form.tsx # zodResolver(createFlashcardSchema)
│   └── ui/                            # re-exports from @repo/ui
│
├── lib/
│   ├── api-client.ts                  # typed fetch wrapper, response types from @repo/validators
│   ├── hooks/
│   │   ├── use-keyboard-shortcuts.ts  # Space/Enter/M/1-4 bindings
│   │   ├── use-speech.ts              # wraps Web Speech API
│   │   └── use-review-queue.ts
│   └── stores/
│       └── review-session.store.ts    # client-side queue state (zustand/context)
│
├── next.config.js
└── package.json
```

### 4.1 Two route groups, two layouts

The App Router route groups `(dashboard)` and `(study)` map directly to the PRD's two UI modes:
- `(dashboard)` — persistent `w-64` sidebar with the recursive tree, `gray-50` background, standard chrome.
- `(study)` — no sidebar, centered max-width container, minimal chrome, for Flip/Quiz/Review screens.

This split means the sidebar and its tree-fetch/tree-state never mount on study screens, keeping those pages focused and fast.

### 4.2 Client-side review session state

The review queue is fetched once (`GET /review/:folderId`) and then walked entirely client-side (current index, flipped state, mastered-this-session count) to keep keyboard interactions instant. Only the outcome of each card is sent back to the API (`PATCH /flashcards/:id/review`); the frontend does not wait on that request to advance to the next card (fire-and-forget with optimistic UI, reconciled on failure).

### 4.3 Keyboard-first input handling

A single `useKeyboardShortcuts` hook is mounted once at the study layout level and dispatches to whichever mode is active, rather than each card component binding its own listeners:

| Key | Action |
|---|---|
| `Space` | Flip card |
| `Enter` / `→` | Next card |
| `M` / `↑` | Mark as mastered |
| `1`–`4` | Select multiple-choice option |

### 4.4 Audio

`useSpeech` wraps `window.speechSynthesis` directly; no audio is fetched from or stored on the backend, per the PRD. This keeps `Flashcard.content` as the single source of truth for what gets spoken.

### 4.5 Form validation

Every user-facing form (`login-form.tsx`, `create-folder-form.tsx`, `create-flashcard-form.tsx`, etc.) uses `react-hook-form` with `zodResolver`, pointed at the **same** Zod schema the backend uses for that endpoint's DTO — imported directly from `@repo/validators`:

```tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createFolderSchema, type CreateFolderDto } from '@repo/validators';

const { register, handleSubmit, formState: { errors } } = useForm<CreateFolderDto>({
  resolver: zodResolver(createFolderSchema),
});
```

Client-side and server-side validation are therefore guaranteed to match — there is no second, hand-maintained set of frontend validation rules to drift out of sync with the API.

---

## 5. Shared Contracts (`packages/validators`)

All request/response shapes crossing the `web` ↔ `api` boundary are defined **once**, as Zod schemas, and imported by both apps. TypeScript types are derived from the schemas via `z.infer<>` rather than hand-written — the schema is the single source of truth for both runtime validation and static types.

```
packages/validators/src/
├── user.schema.ts
├── auth.schema.ts
├── folder.schema.ts
├── flashcard.schema.ts
├── review.schema.ts
├── stats.schema.ts
├── api-response.schema.ts
└── index.ts
```

Key shapes (illustrative):

```typescript
// flashcard.schema.ts
import { z } from 'zod';

export const flashcardTypeSchema = z.enum(['vocabulary', 'grammar', 'concept']);
export const flashcardStatusSchema = z.enum(['learning', 'mastered']);

export const cardExampleSchema = z.object({
  text: z.string(),
  blankText: z.string(),
});

export const cardMetadataSchema = z.object({
  ipa: z.string().optional(),
  pos: z.string().optional(),
  formula: z.string().optional(),
  example: z.array(cardExampleSchema).optional(),
});

export const createFlashcardSchema = z.object({
  folderId: z.string(),
  type: flashcardTypeSchema,
  title: z.string().min(1),
  content: z.string().min(1),
  metadata: cardMetadataSchema.default({}),
});

export const flashcardSchema = createFlashcardSchema.extend({
  id: z.string(),
  status: flashcardStatusSchema,
  viewCount: z.number(),
  failCount: z.number(),
  lastReviewed: z.string().datetime().optional(),
});

// Types are inferred, never hand-written
export type CreateFlashcardDto = z.infer<typeof createFlashcardSchema>;
export type Flashcard = z.infer<typeof flashcardSchema>;
```

```typescript
// folder.schema.ts
import { z } from 'zod';

export const folderSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  description: z.string().optional(),
  parentId: z.string().nullable(),
});

export type Folder = z.infer<typeof folderSchema>;

export type FolderTreeNode = Folder & { children: FolderTreeNode[] };
```

**Backend usage:** NestJS DTOs (via `nestjs-zod`'s `createZodDto`) wrap these schemas directly — no parallel `class-validator` definitions (see §3.1, §8).

**Frontend usage:** forms resolve against the same schemas via `zodResolver` (see §4.5); `api-client.ts` types its return values using the inferred response types (e.g. `Flashcard`, `FolderTreeNode`).

---

## 6. Auth Flow

1. `POST /auth/register` → validated against `registerSchema` (`@repo/validators`) → hash password (bcrypt) → create `User`.
2. `POST /auth/login` → validated against `loginSchema` → verify hash → issue short-lived **access JWT** + long-lived **refresh JWT** (httpOnly cookie for the refresh token).
3. Frontend attaches access JWT as `Authorization: Bearer <token>` on all API calls via `api-client.ts`.
4. `JwtAuthGuard` protects all routes except `/auth/*`; `CurrentUser()` decorator extracts `{ id, email }` from the validated payload for use in every service call's `userId` scoping.
5. On 401, `api-client.ts` transparently calls `/auth/refresh` once and retries the original request before forcing logout.

---

## 7. Gamification: Streak & Heatmap

`StatsService` derives both from `Flashcard.lastReviewed` timestamps rather than a separate activity-log collection (avoids double-writing on every review):

- **Heatmap**: `$group` by day (`$dateToString` on `lastReviewed`) → count of reviews per day → rendered as a GitHub-style grid in shades of `blue-*`.
- **Streak**: walk backward day-by-day from today through the grouped result set until a day with zero activity is found.

If review volume grows large enough that this aggregation becomes slow, the documented fallback is to introduce a lightweight `DailyActivity { userId, date, count }` collection written on each review — noted here as a future optimization, not part of the initial implementation.

---

## 8. Cross-Cutting Concerns

- **Validation**: a global `ZodValidationPipe` (from `nestjs-zod`) is registered in `main.ts` and validates every request body/query/param against the Zod schema attached to its DTO. This replaces `class-validator`'s `ValidationPipe` — there is only one validation mechanism in the codebase, and it is the same one the frontend uses for forms (see §4.5, §5).
- **Error shape**: global exception filter maps all thrown errors — including Zod validation errors — to a shared `ApiErrorResponse` (`packages/validators`) for consistent frontend handling.
- **Cascade deletes**: deleting a `Folder` must delete its descendant folders (via the same `$graphLookup` id set) and all `Flashcard`s under those folder IDs — implemented as a transaction (Mongo session) to avoid orphaned cards.
- **Environment config**: validated at boot via `env.validation.ts` so missing `MONGODB_URI` / JWT secrets fail fast instead of at first request. For consistency with the rest of the codebase, this can also be expressed as a Zod schema (`z.object({ MONGODB_URI: z.string(), JWT_SECRET: z.string(), ... })`) parsed once at startup, rather than a separate `class-validator` config class.

---

## 9. Suggested Build Order

1. `packages/validators` skeleton (User, Auth, ApiResponse schemas).
2. `apps/api`: auth module + users module + Mongo connection + `nestjs-zod` wired into `main.ts`.
3. `apps/api`: folders module + `$graphLookup` tree endpoint.
4. `apps/web`: auth pages (forms via `zodResolver`) + dashboard layout + sidebar tree.
5. `apps/api`: flashcards module (CRUD).
6. `apps/web`: folder/list detail pages, card CRUD UI (forms via `zodResolver`).
7. `apps/api`: review module (Fair Distribution query).
8. `apps/web`: study layout + flip mode + keyboard shortcuts.
9. `apps/web`: quiz variations (multiple choice, fill-blank, listening).
10. `apps/api` + `apps/web`: stats module + heatmap/streak UI.

---

## 10. Summary of Changes from Initial Draft

For an AI coding assistant picking up this document: the key deviation from a "default" NestJS + Mongo + Next.js setup is that **validation and shared types are unified under Zod** instead of split between `class-validator` DTOs (backend) and hand-written interfaces (shared package):

- `packages/types` → renamed **`packages/validators`**, contains Zod schemas only.
- All TS types used across `apps/api` and `apps/web` are `z.infer<>` outputs — never hand-written duplicates.
- NestJS DTOs are thin `createZodDto(...)` wrappers (`nestjs-zod`), not `class-validator` classes.
- Frontend forms use `zodResolver` against the exact same schema instances the backend validates with.
- Mongoose schemas remain **entirely backend-local** (`apps/api/src/modules/**/schemas/`) and are never exported to a shared package or imported by `apps/web`, since (a) their shape intentionally differs from the API contract (DB-only fields like `password`) and (b) Mongoose cannot run in a browser bundle.