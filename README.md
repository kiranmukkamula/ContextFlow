# ContextFlow

ContextFlow is an AI chat application built with **Django REST Framework** and **React**. Unlike standard chat tools, ContextFlow lets you branch conversations into side experiments, selectively merge useful messages back into the main discussion, and automatically manages LLM context to prevent token overflows.

---

## Database Configuration (PostgreSQL)

ContextFlow is connected directly to your local **PostgreSQL** database:
- **Host**: `localhost` (127.0.0.1)
- **Port**: `5432`
- **Database**: `ContextFlow`
- **Connection String**: `postgresql://postgres:1234@localhost:5432/ContextFlow`

All migrations and pre-seeded development records are applied directly inside this PostgreSQL database.

---

## Quick Start (How to Run ContextFlow)

Open two terminals in the project root:

### 1. Start the Backend
```powershell
backend\venv\Scripts\Activate.ps1
python backend/manage.py runserver 127.0.0.1:8000
```
*Backend API will run at: [http://127.0.0.1:8000/](http://127.0.0.1:8000/)*

### 2. Start the Frontend
```powershell
cd frontend
npm run dev
```
*Frontend UI will run at: [http://localhost:5173/](http://localhost:5173/)*

---

## Ready-to-Use Login Credentials

Use either of these accounts to log in immediately:

- **Email**: `kiranmukkamula542@gmail.com` *(or `dev_seed_user@contextflow.internal`)*
- **Password**: `DevSeedPassword123!@#`

*(Or click "Sign Up" on the login page to create any new account).*

---

## Key Features

1. **AI Chat & Streaming**: Fast chat streaming powered by Groq (LLaMA 3.3 / GPT-OSS) and Gemini fallbacks.
2. **Branching**: Fork any conversation into an isolated side branch to explore ideas without cluttering the main thread.
3. **Selective Merging**: Pick specific messages or ideas from a branch and merge them cleanly into the main conversation.
4. **Conflict Resolution**: Detects contradictions between branch messages and main conversation facts before merging.
5. **Smart Context Engine**: Automatically estimates token usage, summarizes older messages, and retains key context.
6. **Rich Markdown & Table Renderer**: Renders tables, comparisons, headers, bold text, and syntax-highlighted code blocks cleanly.
