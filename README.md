
# Krikbuzz Live 🏏

**A Real-Time Cricket Experience Powered by React, Node.js, WebSockets and Generative AI**

Krikbuzz Live is a full-stack live cricket application that delivers real-time match updates, ball-by-ball commentary, AI-powered match insights, interactive fan predictions, leaderboards and community chat.

The application combines real-time communication with AI-powered features to create an interactive experience for cricket fans.

## Features

### 1. Live Cricket Scoreboard

- Live match scores and wickets.
- Over-by-over and ball-by-ball updates.
- Current run rate and innings information.
- Latest delivery information.

### 2. Real-Time Communication

- WebSocket-based live ball broadcasting.
- Reconnection support.
- Missed-ball replay using sequence numbers.
- Multiple simultaneous client connections.

### 3. AI-Powered Commentary

- Automatically generated ball commentary.
- Commentary history for individual matches.
- Gemini API integration with error handling.

### 4. AI Match Assistant

- Ask natural-language questions about a live match.
- Receive answers based on available match information.
- Match-related question answering.

### 5. Over Prediction Challenge

- Predict runs scored in the upcoming over.
- Three prediction categories:
  - 0–5 runs
  - 6–10 runs
  - 11+ runs
- One submitted prediction per user per over.
- Predictions are locked after submission.

**Prediction scoring:**

- Exact prediction: 10 points.
- Adjacent prediction: 3 points.
- Incorrect prediction: 0 points.

### 6. Fan Leaderboard

- Displays fan rankings.
- Shows accumulated prediction points.
- Updates after completed-over prediction scoring.

### 7. Fan Community Chat

- Real-time fan messaging.
- WebSocket message broadcasting.
- Message persistence using MySQL.
- AI-assisted message moderation.
- Rate limiting to prevent chat spam.

### 8. Authentication and Authorization

- User registration and login.
- Password hashing with bcrypt.
- JWT-based authentication.
- Role-based authorization for ADMIN and FAN users.
- Protected admin match simulation endpoint.

### 9. Admin Match Simulation

- Admin-only match simulation.
- Generates simulated cricket deliveries.
- Updates match scores.
- Broadcasts simulated balls through WebSockets.
- Triggers commentary and prediction scoring.

### 10. Responsive UI

- Responsive cricket dashboard.
- Mobile-friendly match cards.
- Prediction and leaderboard panels.
- Responsive fan community chat.

## Technology Stack

| Layer                   | Technologies                |
| ----------------------- | --------------------------- |
| Frontend                | React, Vite, JavaScript     |
| Styling                 | CSS                         |
| Backend                 | Node.js, Express.js         |
| Database                | MySQL                       |
| ORM                     | Prisma                      |
| Real-time communication | WebSocket (`ws`)          |
| Authentication          | JWT, bcryptjs               |
| AI integration          | Google Gemini API           |
| Security                | Helmet, CORS, rate limiting |
| API testing             | Postman, PowerShell         |

## Project Architecture

```text
krikbuzz-live/
│
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       │   ├── AuthPanel.jsx
│       │   ├── CommentaryPanel.jsx
│       │   ├── FanChat.jsx
│       │   ├── MatchAssistant.jsx
│       │   └── PredictionPanel.jsx
│       ├── hooks/
│       │   └── useLiveMatch.js
│       ├── services/
│       │   └── api.js
│       ├── App.jsx
│       ├── App.css
│       └── main.jsx
│
├── server/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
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
- A Gemini API key for AI-powered features.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/codewithmouli/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Set up the MySQL database

Create a MySQL database:

```sql
CREATE DATABASE krikbuzz_live;
```

### 3. Configure backend environment variables

Navigate to the server directory:

```bash
cd server
```

Create a `.env` file using `.env.example` as a template.

Configure the following variables:

```env
PORT=5000
DATABASE_URL="mysql://YOUR_MYSQL_USER:YOUR_MYSQL_PASSWORD@localhost:3306/krikbuzz_live"
JWT_SECRET=YOUR_SECURE_JWT_SECRET
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Never upload actual credentials or API keys to GitHub.

### 4. Install backend dependencies

```bash
npm install
```

Generate the Prisma client and synchronize the database schema:

```bash
npx prisma generate
npx prisma db push
```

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

`ws://localhost:5000/ws`

### 6. Install frontend dependencies

Open another terminal:

```bash
cd client
npm install
```

### 7. Start the frontend

```bash
npm run dev
```

Open:

`http://localhost:5173`

## Important API Endpoints

| Method | Endpoint                         | Description                    |
| ------ | -------------------------------- | ------------------------------ |
| GET    | `/api/health`                  | Health check                   |
| GET    | `/api/matches`                 | Retrieve matches               |
| GET    | `/api/matches/:id/balls`       | Retrieve ball history          |
| POST   | `/api/matches/:id/balls`       | Add a ball                     |
| GET    | `/api/matches/:id/commentary`  | Retrieve commentary            |
| POST   | `/api/matches/:id/ask`         | Ask match-related questions    |
| POST   | `/api/matches/:id/simulate`    | Admin-only simulation          |
| POST   | `/api/matches/:id/predictions` | Submit prediction              |
| GET    | `/api/matches/:id/leaderboard` | Retrieve leaderboard           |
| GET    | `/api/matches/:id/chat`        | Retrieve chat messages         |
| POST   | `/api/matches/:id/chat`        | Send chat message              |
| GET    | `/api/auth/profile`            | Retrieve authenticated profile |

Authentication endpoints are available under `/api/auth`.

## Testing and Verification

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
| Admin simulation                      | Passed  |
| FAN authorization restriction         | Passed  |
| Unauthenticated access restriction    | Passed  |
| Protected profile endpoint            | Passed  |
| 50 simultaneous WebSocket connections | Passed  |
| Live event delivery to 50 clients     | Passed  |
| Frontend production build             | Passed  |
| Production preview                    | Passed  |
| Mobile responsiveness                 | Checked |

The 50-client tests were conducted locally. They do not establish production capacity for 100,000 simultaneous users.

## Production Build

Build the frontend:

```bash
cd client
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Scalability Considerations

The current application demonstrates real-time broadcasting to 50 simultaneous local WebSocket clients.

For larger production deployments, further infrastructure can include:

- Redis Pub/Sub for communication across multiple WebSocket servers.
- Load balancing for distributing client connections.
- Horizontal backend scaling.
- Database indexing and query optimization.
- Monitoring and centralized logging.

These are production-scaling considerations rather than currently implemented features.

## Future Enhancements

- Redis-based distributed WebSocket broadcasting.
- Enhanced admin dashboard.
- Tournament and series management.
- Player statistics and match analytics.
- More advanced AI-generated cricket insights.
- Production deployment and monitoring.

## Project Objective

The objective of Krikbuzz Live is to demonstrate how modern full-stack technologies, real-time communication, AI integration and interactive user experiences can be combined to build an engaging live cricket platform.

