# SC4021 Frontend

Next.js frontend for the AI/LLM Opinion Search Engine.

## Tech Stack

- **Next.js** (App Router)
- **TypeScript**
- **Tailwind CSS**
- **Lucide React** — icons
- **DOMPurify** — sanitize highlighted snippets from Typesense

## Prerequisites

- Node.js 18+
- pnpm

## Setup

```bash
# From the /frontend directory
pnpm install
```

Copy the environment file and fill in the API key:

```bash
cp .env.example .env.local
```

`.env.local`:

```
NEXT_PUBLIC_SEARCH_URL=your_backend_url_here
NEXT_PUBLIC_TYPESENSE_API_KEY=your_api_key_here
```

## Running

```bash
pnpm dev
```

Visit [http://localhost:3000](http://localhost:3000).

## Project Structure

```
frontend/
├── app/
│   ├── layout.tsx          # Root layout, fonts, metadata
│   ├── page.tsx            # Main page — all state lives here
│   └── globals.css         # Tailwind + global styles
├── components/
│   ├── SearchBar.tsx       # Search input + button
│   ├── ResultCard.tsx      # Single result card
│   └── StatsRow.tsx        # Word cloud, polarity donut, query speed
├── lib/
│   └── search.ts           # fetchResults() — all API logic
└── types/
    └── search.ts           # TypeScript types for API response
```

## Editing Guide

| Want to change...              | Edit this file              |
|--------------------------------|-----------------------------|
| API URL or auth headers        | `lib/search.ts`             |
| Results per page               | `lib/search.ts` → `PER_PAGE`|
| How a single result looks      | `components/ResultCard.tsx` |
| Search input / button          | `components/SearchBar.tsx`  |
| Word cloud / donut / speed bar | `components/StatsRow.tsx`   |
| Page layout, filters, state    | `app/page.tsx`              |
| Fonts, metadata                | `app/layout.tsx`            |

## API

The frontend queries the Typesense backend directly via REST:

```
GET /collections/chunks/documents/search
  ?q=<query>
  &query_by=chunk_text
  &page=<page>
  &per_page=12
```

Authentication is via the `X-TYPESENSE-API-KEY` header.

Each result (`SearchHit`) contains:

| Field | Type | Description |
|-------|------|-------------|
| `document.chunk_text` | `string` | Full text of the opinion chunk |
| `document.author` | `string` | Author name |
| `document.article_id` | `number` | Source article ID |
| `document.id` | `string` | Unique document ID |
| `document.polarity` | `"positive" \| "negative"` | Sentiment classification |
| `document.subjectivity` | `"objective" \| "subjective"` | Subjectivity classification |
| `document.tag_list` | `string[]` | Tags (may be absent on some documents) |
| `document.created_at` | `number` | Unix timestamp |
| `highlight.chunk_text.snippet` | `string` | HTML snippet with `<mark>` tags |