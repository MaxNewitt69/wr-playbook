# WR Playbook — Quick Start

## Setup (one time)

1. **Copy the env file and add your Claude API key:**
   ```
   cp .env.example .env
   ```
   Then open `.env` and replace `your_claude_api_key_here` with your key from https://console.anthropic.com/

2. **Install dependencies (already done if you ran install-all):**
   ```
   npm install
   cd client && npm install
   ```

3. **Build the React frontend:**
   ```
   cd client && npm run build
   ```

## Running the app

```
npm start
```

Then open **http://localhost:3001** in your browser.

## Development mode (with hot reload)

```
npm run dev
```

- Backend runs on port 3001
- React dev server runs on port 3000 with proxy to backend

## Replit deployment

1. Upload the whole project to Replit
2. In Replit Secrets, add `ANTHROPIC_API_KEY` with your key
3. Set the run command to: `npm start`
4. The app serves on port 3001

## How to use

1. **Upload Plays** → Take photos of your notebook pages and upload them
2. Claude AI will extract every play, formation, route, and responsibility
3. **Play Library** → Browse, filter, and search your plays
4. **Quiz Center** → Three quiz modes to test your knowledge
5. Add personal notes to any play that auto-save as you type

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: Node.js built-in SQLite (no installation needed)
- **AI**: Claude claude-opus-4-7 vision for play extraction
- **Frontend**: React 18 + React Router
- **Styling**: Custom CSS with dark theme
