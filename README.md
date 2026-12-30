# Volo's Codex

A self-hosted companion for tabletop RPG groups. It answers rules questions from your own rulebook PDFs, citing the page, and keeps a log of your campaigns. The language model and the search run on your machine.

![Home screen, with a field to ask a rules question](docs/images/home.png)

## Features

**Rules chat**
- Short answers taken from the rulebook, with the book and page they came from
- Answers appear as they are written
- Works without an account; signing in with Google saves the history

**Campaigns** (requires sign-in)
- Campaigns for D&D 5e, D&D 2024, Daggerheart and Iron Kingdoms (Reinos de Ferro)
- Session summaries written by the game master
- Logs of damage, healing, kills, downs and critical rolls, with the leaders across the campaign

The interface is available in Portuguese and English, with light and dark themes.

### Current limits

- The chat only searches **D&D 2024** books. PDFs for the other systems are indexed, but the chat has no system selector yet.
- Answers are always in Portuguese, and questions work best in Portuguese.
- Each question is answered on its own, without the earlier messages.

## How it works

```mermaid
flowchart LR
    B[Browser] --> F[Front end<br/>React + Nginx]
    F -->|/api| A[API<br/>ASP.NET Core]
    A --> P[(PostgreSQL)]
    A --> R[RAG service<br/>FastAPI]
    A --> O[Ollama<br/>local LLM]
    R --> C[(Chroma index)]
    K[Rulebook PDFs] --> R
```

1. The model expands the question into rule keywords.
2. The RAG service searches with both the original and the expanded question, combining vector and keyword search, then reranks the results.
3. The model writes the answer from the best passages. If nothing relevant is found, the model is not called and the chat says so.

## Getting started

### Requirements

- [Docker](https://www.docker.com/) with Compose
- An NVIDIA GPU available to Docker. On a machine without one, remove the `deploy` block of the `ollama` service in `docker-compose.yml`; answers will be slower.
- About 25 GB of free disk space for the images and models
- A [Google OAuth client ID](https://console.cloud.google.com/apis/credentials) for sign-in. The rules chat works without it.

### 1. Clone the repository

```bash
git clone https://github.com/jorgevvs2/volos-codex.git
cd volos-codex
```

### 2. Create a `.env` file in the root folder

```dotenv
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com

# Optional
LLM_MODEL=gemma4:e4b
CLOUDFLARE_TUNNEL_TOKEN=
```

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Google sign-in. Add `http://localhost:3000` to the client's authorized JavaScript origins. The front end reads it at build time, so rebuild after changing it. |
| `LLM_MODEL` | Any [Ollama model](https://ollama.com/library). Defaults to `gemma4:e4b`. |
| `CLOUDFLARE_TUNNEL_TOKEN` | Only for publishing the site through a Cloudflare Tunnel. |

### 3. Add your rulebooks

Put the PDFs directly in `VolosCodex.Domain/Books/`. Git ignores this folder, and no books are included. The file name tells the system which game the book belongs to:

| System | File name | Example |
| --- | --- | --- |
| D&D 2024 | contains `dnd2024` or starts with `dnd24` | `dnd2024_phb.pdf` |
| D&D 5e | contains `dnd5` | `dnd5e_phb.pdf` |
| Daggerheart | contains `daggerheart` or starts with `dh` | `daggerheart_core.pdf` |
| Iron Kingdoms | contains `reinos` or `ironkingdoms`, or starts with `ik` | `reinos_core.pdf` |

### 4. Start it

```bash
docker compose up -d --build voloscodex-front
```

This starts everything except the Cloudflare tunnel. The first start takes a while, because it downloads the models and indexes the books. Then open <http://localhost:3000>.

To check whether the books are ready, open <http://localhost:8000/health> and look for `"ready": true`.

The first run also creates a sample campaign.

### Adding or changing books later

New and changed PDFs are indexed when the RAG service restarts:

```bash
docker compose restart rag-service
```

## Services

| Service | Address | Role |
| --- | --- | --- |
| `voloscodex-front` | `localhost:3000` | Site, and proxy from `/api` to the API |
| `voloscodex-api` | `localhost:8080` | Questions, history, campaigns and sessions |
| `rag-service` | `localhost:8000` | PDF indexing and search |
| `ollama` | internal only | Language model |
| `postgres` | `localhost:5432` | Users, chats and campaigns |
| `redis` | `localhost:6379` | Configured, but not used yet |
| `cloudflared` | none | Optional public tunnel |

The Compose file is set up for local use, with a fixed database password and published database ports. Review both before exposing the server.

## Development

```text
VolosCodex.API/             Controllers and startup
VolosCodex.Application/     Use cases, prompts and book search
VolosCodex.Domain/          Entities, interfaces and the Books folder
VolosCodex.Infrastructure/  Database, Ollama and RAG clients
rag-service/                PDF indexing and search (Python)
volos-codex-front-react/    Site (React, TypeScript, MUI)
docs/                       Design notes and plans
```

Rebuild a single service after changing it:

```bash
docker compose up -d --build voloscodex-api
```

Database migrations run when the API starts.

### Checks

Front end, with Node.js 20:

```bash
cd volos-codex-front-react
npm install
npm test -- --watchAll=false
npx tsc --noEmit
```

`npm start` opens the interface alone: the development server has no proxy to the API, so use the Docker version to test with data.

API, with the .NET 10 SDK:

```bash
dotnet build VolosCodex.API
```

Search quality, with the RAG service running. It checks whether the right page is among the top results for the questions in `rag-service/eval/questions.json`, whose page numbers refer to the maintainer's Portuguese D&D 2024 PDF:

```bash
docker compose run --rm --no-deps -v ./rag-service/eval:/eval rag-service python /eval/run_eval.py --url http://rag-service:8000
```

## Contributing

Issues and pull requests are welcome.

## License

MIT.
