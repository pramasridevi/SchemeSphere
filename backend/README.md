# SchemeSphere – Backend API Server

This server provides account authentication, MongoDB-backed citizen profiles, and a sourced government-scheme catalog.

---

## Features

- **Password Hashing** with `bcryptjs`
- **Session Tokens** with `jsonwebtoken`
- **Citizen profiles and scheme records** with MongoDB
- **Rule-based eligibility screening** with eligible, potentially eligible, and not-eligible results, missing information, and relevance-ranked recommendations
- **Persistent scheme favorites and document checklist progress** on citizen profiles

---

## Getting Started

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`, then set a reachable MongoDB connection string and a private JWT signing secret. Local development may use the JSON-file account store when MongoDB is not configured; production requires MongoDB because serverless filesystem storage is not persistent.

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/schemesphere
JWT_SECRET=replace_with_a_long_random_secret
```

For local frontend development, the Vite `/api` proxy forwards requests to `http://localhost:5000`. For a deployed frontend and backend, set `VITE_API_BASE_URL` in the frontend project to the backend deployment origin followed by `/api`, and configure `CLIENT_URL` in the backend project to the frontend origin (scheme and hostname only). Add additional trusted origins, such as preview deployments, to `CORS_ORIGINS` as a comma-separated list.

### 3. Start the Server
```bash
npm start
# or for auto-reloading during development:
npm run dev
```

The server runs at: `http://localhost:5000`

## Deploying the Backend to Vercel

Create a separate Vercel project for this backend and set its **Root Directory** to `backend`. The catch-all function in `api/[...path].js` forwards `/api/*` requests to the existing Express routes; no API path rewrite is needed. Configure these Vercel environment variables for every environment where the application will run:

- `MONGODB_URI`: MongoDB Atlas connection string. Allow the Vercel deployment to connect in the Atlas Network Access settings.
- `JWT_SECRET`: a long, random private signing secret.
- `CLIENT_URL`: the exact deployed frontend origin, for example `https://your-frontend-domain.vercel.app` (do not include a path or trailing slash).
- `CORS_ORIGINS`: optional comma-separated additional frontend origins.

In the separate frontend Vercel project, configure the build-time variable `VITE_API_BASE_URL` to the backend deployment's origin followed by `/api` (for example, `https://your-backend-domain.vercel.app/api`). Redeploy the frontend after changing it because Vite embeds this value at build time. Do not commit credentials or put secrets in `VITE_*` variables.

The health endpoint is `GET /api/health`. Its `database` field should be `ready` before registration or login can use persistent accounts. A missing or unreachable database returns a clear HTTP 503 rather than silently saving accounts to temporary serverless storage.

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Healthcheck & service status |
| `POST` | `/api/auth/register` | Creates a citizen account after validating details |
| `POST` | `/api/auth/login` | Validates email and password, then issues a JWT session token |
| `PUT` | `/api/auth/profile` | Updates legacy account preferences |
| `GET` | `/api/profile` | Gets the authenticated citizen's MongoDB profile |
| `PUT` | `/api/profile` | Validates and saves the authenticated citizen's full profile in MongoDB |
| `GET` | `/api/schemes` | Gets the official scheme catalog |
| `GET` | `/api/schemes/matches` | Evaluates configured scheme rules, ranks recommendations, and returns reasons and missing information |
| `PATCH` | `/api/schemes/:schemeId/favorite` | Saves or removes a favorite scheme |
| `PUT` | `/api/schemes/:schemeId/checklist` | Saves completed required-document checklist items |
| `POST` | `/api/assistant/chat` | Answers a scheme question in the requested supported language |

Profile, match, favorite, and checklist endpoints require an `Authorization: Bearer <token>` header. Aadhaar and DigiLocker credentials or document numbers are not collected. The scheme catalog is seeded from official government portals when MongoDB connects. Without `MONGODB_URI` or an available database, profile and scheme endpoints return HTTP 503; they do not fall back to demo data.

The matching result is a preliminary discovery aid, not a government eligibility decision. It evaluates only the explicit rules configured for a catalog scheme against the citizen's self-reported answers; unknown answers remain potentially eligible, and a known failed rule is reported separately. Relevance ranking uses occupation and selected interests. Government authorities and lenders make final decisions. Current catalog sources: [PM-KISAN](https://pmkisan.gov.in/) and [PM SVANidhi](https://pmsvanidhi.mohua.gov.in/).

The assistant route uses an OpenAI-compatible chat-completions endpoint configured with `AI_API_KEY`, `AI_API_URL`, and `AI_MODEL`. It returns HTTP 503 when no key is configured; it does not fabricate a response. The selected language code is validated and included in a system instruction. Relevant MongoDB catalog facts and the user's question are sent to the configured provider; profile data is not included. The assistant may explain the catalog but must not decide eligibility or add unsupported scheme facts.
