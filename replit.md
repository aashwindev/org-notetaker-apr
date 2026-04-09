# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Contains the **Notepane** app — a two-pane note-taking tool for employees and founders that captures raw notes on the left and automatically structures action items on the right.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite, TanStack Query, shadcn/ui, wouter, framer-motion

## Artifacts

- `artifacts/notepane` — main React/Vite web app, preview at `/`
- `artifacts/api-server` — Express API server, served at `/api`
- `artifacts/mockup-sandbox` — design sandbox, served at `/__mockup`

## Features

- Two-pane layout: raw text editor (left) + structured view (right)
- `# ` prefix = section header, `- ` prefix = task
- Tasks become clickable status cards: To Do → In Progress → Done
- Auto-continuing dashes on Enter in task lines
- Voice input via Web Speech API with auto-detection of action items
- Sidebar with notes list, task counts, and stats overview
- Debounced auto-save (500ms) with task sync
- Dark mode toggle

## DB Schema

- `notes` — id, title, content, createdAt, updatedAt
- `tasks` — id, noteId (FK), title, status, assignee, dueDate, sortOrder, createdAt

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
