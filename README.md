# Budget Management Chatbot

WhatsApp chatbot for personal budget control, backed by Google Sheets.

## Stack

- Node.js 20+ / TypeScript
- [whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js) — WhatsApp interface
- Google Sheets API — data storage
- OpenAI (or compatible API) — natural language interpretation via function calling

All spreadsheet access goes through typed contracts in `src/contracts/`. The AI never reads or writes the sheet directly.

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Google Sheets

1. Create a Google Cloud project and enable the Google Sheets API.
2. Create a Service Account and download the JSON key to `credentials/service-account.json`.
3. Create a Google Spreadsheet and share it with the service account email (Editor).
4. Copy the spreadsheet ID from the URL into `.env`.

```bash
cp .env.example .env
# Edit .env with your values
npm run init-sheet
```

### 3. WhatsApp

On first run, scan the QR code printed in the terminal.

```bash
npm run dev
```

### 4. AI (optional for degraded mode)

Set `LLM_API_KEY` in `.env`. Without it, the bot runs in degraded mode supporting `saldo` and `gastei 50 lazer`.

## Environment variables

| Variable | Description |
|----------|-------------|
| `SPREADSHEET_ID` | Google Spreadsheet ID |
| `GOOGLE_SERVICE_ACCOUNT_PATH` | Path to service account JSON |
| `AUTHORIZED_PHONE` | Allowed WhatsApp number (country code, no +) |
| `LLM_PROVIDER` | `openai` or `openai-compatible` |
| `LLM_API_KEY` | API key for the LLM provider |
| `LLM_MODEL` | Model name (default: `gpt-4o-mini`) |
| `LLM_BASE_URL` | Optional base URL for compatible APIs |
| `CONFIRMATION_THRESHOLD` | Values above this require confirmation (default: 500) |

## Project structure

```
src/
├── ai/           # LLM provider + orchestrator
├── config/       # Environment config
├── contracts/    # Typed sheet operations (tools)
├── domain/       # Types, validators, default categories
├── setup/        # Onboarding wizard
├── session/      # Conversation state persistence
├── sheets/       # Google Sheets client
├── whatsapp/     # WhatsApp client + message handler
└── index.ts      # Entry point
```

## Usage examples

After setup:

- `gastei 45 no mercado`
- `saldo`
- `quanto gastei em lazer?`
- `listar lançamentos de junho`

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Run with hot reload |
| `npm run build` | Compile TypeScript |
| `npm start` | Run compiled build |
| `npm run init-sheet` | Create/verify spreadsheet tabs |
