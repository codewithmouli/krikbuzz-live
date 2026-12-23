# Krikbuzz Live 🏏

**A Real-Time Cricket Experience Powered by React, Node.js, WebSockets, MySQL and Generative AI**

Krikbuzz Live is a full-stack, real-time cricket match platform that brings together live score updates, ball-by-ball commentary, AI-powered match insights, interactive fan predictions, leaderboards and community chat.

The application features an automatically running ODI demo match, real-time WebSocket communication, persistent match data and AI-assisted features to create an interactive experience for cricket fans.

## Features

### 1. Live Cricket Scoreboard

- Live match scores, wickets and overs.
- Ball-by-ball and over-by-over updates.
- Current run rate and innings information.
- Latest delivery information.
- First-innings summary and second-innings target.
- Match result display.

### 2. Automated ODI Demo Match

- Permanent demo match with ID `demo`.
- Automatically generates a simulated delivery every 3 seconds.
- Supports two innings with a maximum of 50 overs per innings.
- Ends an innings after 10 wickets or 50 overs.
- Automatically transitions from the first innings to the innings break and second innings.
- Calculates the chase target and match result.
- Starts a new ODI cycle after displaying the previous result.
- Preserves historical ball, prediction and commentary records across cycles.
- Admin-controlled simulator pause, resume and status endpoints.

### 3. Real-Time Communication

- WebSocket-based live ball broadcasting.
- Reconnection support.
- Missed-ball replay using sequence numbers.
- Ordered delivery updates.
- Multiple simultaneous client connections.

### 4. AI-Powered Commentary

- Automatically generated commentary based on match deliveries.
- Commentary history for individual matches.
- Google Gemini API integration.
- Deterministic fallback commentary when AI requests fail or quota limits are reached.

### 5. AI Match Assistant

- Ask natural-language questions about a live match.
- Receive answers grounded in available match information.
- Match-related question answering.
- Avoids presenting unsupported information as match facts.

### 6. Over Prediction Challenge

- Predict the total runs scored in the upcoming over.
- Three prediction categories:
  - 0–5 runs
  - 6–10 runs
  - 11+ runs
- One prediction per user, match, cycle, innings and over.
- Predictions lock once the relevant over begins.
- Predictions are scored after the over is completed.

**Prediction scoring:**

| Prediction Result    | Points |
| -------------------- | -----: |
| Exact bucket         |     10 |
| Adjacent bucket      |      3 |
| Completely incorrect |      0 |

Predictions are associated with the relevant ODI cycle, so scores from different cycles remain separate.

### 7. Fan Leaderboard

- Displays fan rankings.
- Shows accumulated prediction points.
- Updates after completed-over prediction scoring.
- Supports cycle-based prediction results.

### 8. Fan Community Chat

- Real-time fan messaging.
- WebSocket message broadcasting.
- Message persistence using MySQL.
- AI-assisted message moderation.
- Rate limiting to prevent chat spam.
- Rejection of messages identified as violating moderation rules.

### 9. Authentication and Authorization

- User registration and login.
- Password hashing with bcrypt.
- JWT-based authentication.
- Role-based authorization for ADMIN and FAN users.
- Protected administrative endpoints.

### 10. Admin Match Controls

- Admin-only manual match simulation.
- Automated demo simulator pause and resume.
- Simulator status endpoint.
- Protected access using JWT authentication and role authorization.

### 11. Responsive UI

- Responsive cricket dashboard.
- Live match information.
- Commentary and AI assistant panels.
- Prediction and leaderboard panels.
- Fan community chat.
- Mobile-friendly layouts.

## Technology Stack

| Layer                   | Technologies                    |
| ----------------------- | ------------------------------- |
| Frontend                | React, Vite, JavaScript         |
| Styling                 | CSS                             |
| Backend                 | Node.js, Express.js             |
| Database                | MySQL                           |
| ORM                     | Prisma                          |
| Real-time communication | WebSocket (`ws`)              |
| Authentication          | JWT, bcryptjs                   |
| AI integration          | Google Gemini API               |
| Security                | Helmet, CORS, rate limiting     |
| Testing                 | Node.js test runner, PowerShell |
| API testing             | Postman                         |

## Project Architecture

```text
krikbuzz-live/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AuthPanel.jsx
│   │   │   ├── CommentaryPanel.jsx
│   │   │   ├── FanChat.jsx
│   │   │   ├── MatchAssistant.jsx
│   │   │   └── PredictionPanel.jsx
│   │   ├── hooks/
│   │   │   └── useLiveMatch.js
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── baseline.prisma
│   │   └── schema.prisma
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── demoMatchSimulator.js
│   │   │   └── predictionService.test.js
│   │   ├── sockets/
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
├── api-test.http
├── .gitignore
└── README.md
```

## Prerequisites

Install the following before running the application:

- Node.js and npm.
- MySQL Server.
- Git.
- A Google Gemini API key for AI-powered features.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/codewithmouli/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Create the MySQL database

Open MySQL Workbench or a MySQL terminal and execute:

```sql
CREATE DATABASE krikbuzz_live;
```

### 3. Configure backend environment variables

Navigate to the backend directory:

```bash
cd server
```

Create a `.env` file using `.env.example` as a template.

Configure:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
DATABASE_URL="mysql://YOUR_MYSQL_USER:YOUR_MYSQL_PASSWORD@localhost:3306/krikbuzz_live"
JWT_SECRET=YOUR_SECURE_RANDOM_SECRET
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Replace the placeholder values with your own local configuration.

**Important:** Never commit actual database credentials, JWT secrets or API keys to GitHub.

### 4. Install backend dependencies

From the `server` directory:

```bash
npm install
```

Generate the Prisma client and apply the committed database migrations:

```bash
npx prisma generate
npx prisma migrate deploy
```

The migration history includes the initial database baseline and the subsequent ODI-cycle schema changes.

For future local schema development, use Prisma migrations rather than directly synchronizing the schema with `db push`.

### 5. Start the backend

For development:

```bash
npm run dev
```

For normal execution:

```bash
npm start
```

The backend runs at:

`http://localhost:5000`

The WebSocket endpoint is:

`ws://localhost:5000/ws?matchId=demo`

The automated demo simulator starts with the backend.

### 6. Configure frontend environment variables

Open another terminal and navigate to the client directory:

```bash
cd client
```

Create a `.env` file using `.env.example` as a template.

Configure:

```env
VITE_API_URL=http://localhost:5000
VITE_WS_URL=ws://localhost:5000
```

### 7. Install frontend dependencies

```bash
npm install
```

### 8. Start the frontend

```bash
npm run dev
```

Open the application:

`http://localhost:5173`

## Important API Endpoints

### Authentication and Match APIs

| Method | Endpoint                        | Description                    |
| ------ | ------------------------------- | ------------------------------ |
| GET    | `/api/health`                 | Health check                   |
| POST   | `/api/auth/signup`            | Register a user                |
| POST   | `/api/auth/login`             | Authenticate a user            |
| GET    | `/api/auth/profile`           | Retrieve authenticated profile |
| GET    | `/api/matches`                | Retrieve available matches     |
| GET    | `/api/matches/:id/balls`      | Retrieve ball history          |
| GET    | `/api/matches/:id/commentary` | Retrieve commentary            |
| POST   | `/api/matches/:id/ask`        | Ask match-related questions    |

### Predictions and Chat

| Method | Endpoint                         | Description            |
| ------ | -------------------------------- | ---------------------- |
| POST   | `/api/matches/:id/predictions` | Submit a prediction    |
| GET    | `/api/matches/:id/leaderboard` | Retrieve leaderboard   |
| GET    | `/api/matches/:id/chat`        | Retrieve chat messages |
| POST   | `/api/matches/:id/chat`        | Send a chat message    |

### Administrative APIs

These endpoints require an authenticated ADMIN user.

| Method | Endpoint                             | Description                      |
| ------ | ------------------------------------ | -------------------------------- |
| POST   | `/api/matches/:id/simulate`        | Trigger manual match simulation  |
| POST   | `/api/admin/demo-simulator/pause`  | Pause automated demo simulation  |
| POST   | `/api/admin/demo-simulator/resume` | Resume automated demo simulation |
| GET    | `/api/admin/demo-simulator/status` | Check simulator status           |

### WebSocket

Connect using:

```text
ws://localhost:5000/ws?matchId=demo&since=0
```

The `since` parameter supports reconnect replay using the last received sequence number.

Live ball updates include a monotonically increasing sequence number, allowing clients to process events in order and recover missed deliveries.

## ODI Demo Match Logic

The demo match follows a repeated 50-over ODI structure.

1. The first innings begins with a maximum of 50 overs.
2. The first innings ends after 10 wickets or 50 overs.
3. An innings break occurs and the second-innings target is calculated.
4. The second innings continues until the target is reached, the team is all out, or 50 overs are completed.
5. The match result is calculated and displayed.
6. A new ODI cycle starts automatically after the result display period.

Each cycle has its own identifier through `cycleNumber`. Historical match data is retained rather than overwritten when a new cycle begins.

## Testing and Verification

### Backend automated tests

Run from the `server` directory:

```bash
npm test
```

The prediction service tests cover:

- Run bucket classification.
- Boundary values for all three prediction categories.
- Exact prediction scoring.
- Adjacent bucket scoring.
- Completely incorrect prediction scoring.

**Latest verification:**

| Test                     | Result    |
| ------------------------ | --------- |
| Prediction service tests | 11 passed |
| Failed tests             | 0         |

### Additional development verification

The following checks have been performed during development:

| Test                                  | Result  |
| ------------------------------------- | ------- |
| Backend health endpoint               | Passed  |
| Match and ball APIs                   | Passed  |
| Ball sequence history                 | Passed  |
| WebSocket reconnect replay            | Passed  |
| Live ball broadcasting                | Passed  |
| Prediction scoring                    | Passed  |
| Chat rate limiting                    | Passed  |
| Threat-message moderation             | Passed  |
| Admin simulation authorization        | Passed  |
| FAN authorization restriction         | Passed  |
| Unauthenticated access restriction    | Passed  |
| Protected profile endpoint            | Passed  |
| 50 simultaneous WebSocket connections | Passed  |
| Live event delivery to 50 clients     | Passed  |
| Frontend production build             | Passed  |
| Production preview                    | Passed  |
| Mobile responsiveness                 | Checked |

The 50-client WebSocket tests were conducted locally. They do not establish production capacity for 100,000 simultaneous users.

## Production Build

Build the frontend from the `client` directory:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

The latest verified frontend build completed successfully using Vite.

## Scalability Considerations

The current application demonstrates real-time broadcasting to 50 simultaneous local WebSocket clients.

Potential improvements for larger production deployments include:

- Redis Pub/Sub for communication across multiple WebSocket servers.
- Load balancing for distributing client connections.
- Horizontal backend scaling.
- Database indexing and query optimization.
- Monitoring and centralized logging.

These are future production-scaling considerations and are not represented as currently implemented features.

## Future Enhancements

- Redis-based distributed WebSocket broadcasting.
- Enhanced admin dashboard.
- Tournament and series management.
- Player statistics and match analytics.
- More advanced AI-generated cricket insights.
- Production deployment and monitoring.

## Project Objective

Krikbuzz Live demonstrates how modern full-stack technologies, real-time communication, database persistence, AI integration and interactive user experiences can be combined to build an engaging live cricket platform.
