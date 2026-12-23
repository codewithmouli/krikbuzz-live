# Krikbuzz Live – System Architecture

## 1. Project Overview

Krikbuzz Live is a full-stack, real-time cricket platform that provides live match updates, automated ODI simulation, AI-powered commentary, match-related question answering, fan predictions, leaderboards, and moderated fan chat.

The application follows a client-server architecture. The frontend communicates with the backend through REST APIs for standard operations and WebSockets for real-time match updates and fan interactions.

### Technology Stack

| Layer                   | Technologies                                                 |
| ----------------------- | ------------------------------------------------------------ |
| Frontend                | React.js, Vite, JavaScript, CSS                              |
| Backend                 | Node.js, Express.js                                          |
| Database                | MySQL                                                        |
| ORM                     | Prisma                                                       |
| Real-time communication | WebSocket (`ws`)                                           |
| Authentication          | JWT, bcryptjs                                                |
| AI integration          | Google Gemini API                                            |
| Testing                 | Node.js built-in test runner, API testing, WebSocket testing |
| Version control         | Git and GitHub                                               |

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    U["Fan / User"]
    A["Admin"]

    subgraph Frontend["Frontend – React + Vite"]
        UI["Match Dashboard"]
        SCORE["Live Scoreboard"]
        COMMENT["AI Commentary Panel"]
        CHAT["Fan Chat"]
        PRED["Prediction Panel"]
        ASSIST["AI Match Assistant"]
    end

    subgraph Backend["Backend – Node.js + Express"]
        API["REST API Layer"]
        AUTH["Authentication & Authorization"]
        MATCH["Match & Ball Controllers"]
        PREDAPI["Prediction & Leaderboard"]
        CHATAPI["Chat & Moderation"]
        AI["AI Services"]
        SIM["Automated ODI Simulator"]
        WS["WebSocket Server"]
    end

    subgraph External["External Service"]
        GEMINI["Google Gemini API"]
    end

    subgraph Storage["Persistence Layer"]
        PRISMA["Prisma ORM"]
        DB[("MySQL Database")]
    end

    U --> UI
    A --> UI

    UI --> SCORE
    UI --> COMMENT
    UI --> CHAT
    UI --> PRED
    UI --> ASSIST

    UI <-->|HTTP / JSON| API
    UI <-->|WebSocket| WS

    API --> AUTH
    API --> MATCH
    API --> PREDAPI
    API --> CHATAPI
    API --> AI

    SIM --> MATCH
    SIM --> WS

    MATCH --> PRISMA
    PREDAPI --> PRISMA
    CHATAPI --> PRISMA
    AUTH --> PRISMA
    AI --> GEMINI

    PRISMA --> DB
    WS --> UI
```

### Architecture Components

**1. Frontend Layer**

The React frontend provides the interactive user interface.

Main responsibilities:

- Display live match information and scorecards.
- Receive real-time match updates.
- Display AI-generated commentary.
- Allow fans to submit over predictions.
- Display prediction results and leaderboards.
- Support fan chat and match-related questions.
- Provide authentication and role-based interfaces.

**2. Backend Layer**

The Node.js and Express backend handles application logic and API requests.

Main responsibilities:

- User registration and login.
- Authentication and authorization.
- Match and ball management.
- Prediction submission and scoring.
- Chat message validation and moderation.
- AI commentary and match question answering.
- Automated ODI match simulation.

**3. Real-Time Communication Layer**

The application uses the native WebSocket library `ws`.

Responsibilities:

- Broadcast live match updates.
- Deliver real-time fan interactions.
- Maintain communication with connected clients.
- Support reconnect and replay of available events using sequence information.

**4. Database Layer**

MySQL stores application data, while Prisma ORM handles database access.

Responsibilities:

- Persist users and match information.
- Store ball-by-ball records.
- Store fan predictions and prediction points.
- Maintain chat and commentary records.
- Preserve historical match cycles.

**5. AI Integration Layer**

Google Gemini API is integrated for AI-powered cricket commentary and match-related question answering.

The application also includes fallback handling when AI generation is unavailable or temporarily limited.

---

## 3. Database Architecture and Data Model

The application uses a relational MySQL database with Prisma ORM.

The database schema is defined in `server/prisma/schema.prisma`.

### Main Data Entities

| Entity      | Purpose                                                                |
| ----------- | ---------------------------------------------------------------------- |
| User        | Stores user account information, password hash and role.               |
| Match       | Stores match details, innings state, scoreboard and cycle information. |
| Ball        | Stores individual ball-by-ball match events.                           |
| Prediction  | Stores fan predictions for upcoming overs and their points.            |
| ChatMessage | Stores fan chat messages and moderation status.                        |
| Commentary  | Stores commentary associated with an individual ball.                  |

### Entity Relationship Diagram

The following diagram represents the relationships implemented in the Prisma schema.

```mermaid
erDiagram
    User ||--o{ Prediction : submits
    User ||--o{ ChatMessage : sends
    Match ||--o{ Ball : contains
    Match ||--o{ Prediction : receives
    Match ||--o{ ChatMessage : contains
    Ball ||--o| Commentary : has

    User {
        String id PK
        String name
        String email UK
        String passwordHash
        UserRole role
        DateTime createdAt
    }

    Match {
        String id PK
        String title
        MatchStatus status
        MatchPhase phase
        Int cycleNumber
        Int currentInnings
        Int totalRuns
        Int wickets
        Int legalBalls
        Int firstInningsRuns
        Int firstInningsWickets
        Int firstInningsLegalBalls
        Int target
        String result
        DateTime createdAt
        DateTime updatedAt
    }

    Ball {
        Int id PK
        String matchId FK
        Int cycleNumber
        Int seq
        Int innings
        Int overNumber
        Int deliveryInOver
        Int runs
        Int batterRuns
        Int extraRuns
        String extraType
        Boolean isLegal
        Boolean isWicket
        String wicketType
        DateTime createdAt
    }

    Prediction {
        String id PK
        String userId FK
        String matchId FK
        Int cycleNumber
        Int innings
        Int overNumber
        PredictionBucket bucket
        Int points
        DateTime createdAt
    }

    ChatMessage {
        String id PK
        String userId FK
        String matchId FK
        String text
        ModerationStatus moderationStatus
        DateTime createdAt
    }

    Commentary {
        String id PK
        Int ballId FK
        String text
        DateTime createdAt
    }
```

### Database Relationships

- A user can submit multiple predictions.
- A user can send multiple chat messages.
- A match can contain multiple ball records.
- A match can receive multiple predictions.
- A match can contain multiple chat messages.
- A ball can have zero or one associated commentary record.
- Each prediction belongs to one user and one match.
- Each chat message belongs to one user and one match.
- Each ball belongs to one match.

### Database Constraints and Indexes

The Prisma schema defines the following important constraints:

**User**

- `id` is a string primary key generated using `cuid()`.
- `email` is unique.

**Ball**

- `id` is an auto-incrementing integer primary key.
- `@@unique([matchId, seq])` prevents duplicate sequence numbers within a match.
- `@@index([matchId, cycleNumber, innings, overNumber])` supports match-cycle and over-based queries.

**Prediction**

- `id` is a string primary key generated using `cuid()`.
- `@@unique([userId, matchId, cycleNumber, innings, overNumber])` prevents duplicate predictions for the same user and over context.
- `@@index([matchId, cycleNumber, points])` supports match-cycle leaderboard queries.

**ChatMessage**

- `id` is a string primary key generated using `cuid()`.
- `text` is limited to 1000 characters.
- `@@index([matchId, createdAt])` supports match chat history queries.

**Commentary**

- `id` is a string primary key generated using `cuid()`.
- `ballId` is unique, allowing at most one commentary record per ball.

### Database Enums

The application uses the following Prisma enums:

| Enum             | Values                                                                  |
| ---------------- | ----------------------------------------------------------------------- |
| UserRole         | `FAN`, `ADMIN`                                                      |
| MatchStatus      | `LIVE`, `COMPLETED`                                                 |
| MatchPhase       | `FIRST_INNINGS`, `INNINGS_BREAK`, `SECOND_INNINGS`, `COMPLETED` |
| PredictionBucket | `ZERO_TO_FIVE`, `SIX_TO_TEN`, `ELEVEN_PLUS`                       |
| ModerationStatus | `PENDING`, `APPROVED`, `REJECTED`                                 |

### Referential Integrity

The schema defines foreign-key relationships between users, matches, balls, predictions, chat messages and commentary.

Configured cascading deletion ensures that related records are removed when their referenced parent records are deleted.

---

## 4. Match Cycle Design

Krikbuzz Live supports repeated automated ODI demo match cycles.

The `cycleNumber` field distinguishes records belonging to different match cycles.

The match phase is represented using the following states:

- `FIRST_INNINGS`
- `INNINGS_BREAK`
- `SECOND_INNINGS`
- `COMPLETED`

The Match model stores the current innings, runs, wickets, legal balls, first innings summary, target and match result.

This design allows the application to maintain historical ball records and predictions instead of overwriting previous cycles.

A prediction is associated with a specific match, cycle, innings and over.

---

## 5. Real-Time Communication Architecture

Krikbuzz Live uses WebSockets for live updates instead of relying entirely on repeated HTTP polling.

### Event Flow

```mermaid
sequenceDiagram
    participant SIM as ODI Simulator
    participant API as Backend
    participant DB as MySQL
    participant WS as WebSocket Server
    participant UI as React Client

    SIM->>API: Generate delivery
    API->>DB: Save ball record
    DB-->>API: Persistence confirmation
    API->>WS: Broadcast updated match state
    WS-->>UI: Real-time match event
    UI->>UI: Update scoreboard
```

### Reconnection Support

The WebSocket connection supports sequence-based replay using the `since` query parameter.

Example:

```text
ws://localhost:5000/ws?matchId=demo&since=0
```

This allows a reconnecting client to request available events after a previously received sequence number.

---

## 6. Automated ODI Match Simulation

The application includes an automated demo ODI simulator.

### Simulation Flow

```mermaid
flowchart TD
    START["Start Demo Match"]
    BALL["Generate Delivery"]
    SAVE["Persist Ball Record"]
    UPDATE["Update Score and Match State"]
    BROADCAST["Broadcast Live Update"]
    CHECK{"Innings Complete?"}
    BREAK["Innings Break"]
    SECOND["Start Second Innings"]
    RESULT["Calculate Match Result"]
    NEXT["Start Next Match Cycle"]

    START --> BALL
    BALL --> SAVE
    SAVE --> UPDATE
    UPDATE --> BROADCAST
    BROADCAST --> CHECK

    CHECK -->|No| BALL
    CHECK -->|First innings complete| BREAK
    BREAK --> SECOND
    SECOND --> BALL
    CHECK -->|Second innings complete| RESULT
    RESULT --> NEXT
    NEXT --> START
```

### ODI Rules

The simulator follows these match conditions:

- Maximum 50 overs per innings.
- Maximum 10 wickets per innings.
- Two innings per match cycle.
- Innings break between the first and second innings.
- Target-based second innings.
- Match completion when the chase is achieved or the innings ends.
- Historical records are preserved between cycles.

The demo simulator generates one delivery every three seconds.

### Simulator Controls

Administrative simulator controls are provided through:

| Method | Endpoint                             | Purpose                         |
| ------ | ------------------------------------ | ------------------------------- |
| POST   | `/api/admin/demo-simulator/pause`  | Pause the automated simulator.  |
| POST   | `/api/admin/demo-simulator/resume` | Resume the automated simulator. |
| GET    | `/api/admin/demo-simulator/status` | Retrieve simulator status.      |

These endpoints are protected by the application's admin authorization.

---

## 7. Prediction and Scoring Architecture

Fans can predict the total runs scored in the next over.

### Available Prediction Buckets

- `ZERO_TO_FIVE`
- `SIX_TO_TEN`
- `ELEVEN_PLUS`

### Scoring Rules

| Prediction Result | Points |
| ----------------- | -----: |
| Exact bucket      |     10 |
| Adjacent bucket   |      3 |
| Incorrect bucket  |      0 |

### Prediction Workflow

1. The user selects a prediction bucket.
2. The backend validates the request.
3. The prediction is stored in MySQL.
4. The prediction is associated with the match, user, cycle, innings and over.
5. Once the over starts, new predictions for that over are locked.
6. After the over is completed, the prediction is evaluated.
7. Points are calculated and reflected in the leaderboard.

The database constraints help prevent duplicate predictions for the same user and over context.

---

## 8. AI Integration Architecture

Krikbuzz Live uses Google Gemini API for AI-powered features.

### AI Commentary

The commentary service generates cricket-related commentary based on match information.

Commentary records are associated with individual ball records through the `Commentary` model.

The system includes fallback handling so that commentary can still be provided when the external AI service is unavailable or its quota is temporarily exhausted.

### AI Match Assistant

The match assistant answers questions about the current match using available match information.

The answers are designed to be grounded in the match context rather than treating the model as the source of live scoreboard data.

### AI Request Flow

```mermaid
flowchart TD
    USER["User or Match Event"]
    SERVICE["Backend AI Service"]
    CONTEXT["Prepare Match Context"]
    GEMINI["Google Gemini API"]
    CHECK{"AI Response Available?"}
    RESPONSE["Return AI-Generated Response"]
    FALLBACK["Use Deterministic Fallback"]
    STORE["Store Commentary When Applicable"]

    USER --> SERVICE
    SERVICE --> CONTEXT
    CONTEXT --> GEMINI
    GEMINI --> CHECK
    CHECK -->|Yes| RESPONSE
    CHECK -->|No| FALLBACK
    RESPONSE --> STORE
    FALLBACK --> STORE
```

AI output is handled by the backend before being returned to the frontend.

---

## 9. Authentication and Authorization

The application uses JWT-based authentication and bcryptjs for password hashing.

### User Roles

- `FAN`: Can access fan-facing features such as predictions and chat.
- `ADMIN`: Has access to administrative operations, including simulator controls.

### Authentication Flow

1. A user registers or logs in through the frontend.
2. The backend validates the supplied credentials.
3. Passwords are stored as hashes using bcryptjs.
4. The backend issues a JWT after successful authentication.
5. Protected API routes validate the token.
6. Role-based authorization restricts administrative operations.

The User model stores the password hash in `passwordHash`, not the original password.

---

## 10. API and Communication Design

The application uses two primary communication mechanisms.

### REST APIs

REST endpoints handle standard operations such as:

- Authentication.
- User profile retrieval.
- Match information.
- Ball records.
- Predictions.
- Leaderboards.
- Chat operations.
- AI commentary and match questions.
- Administrative simulator controls.

### WebSockets

WebSockets handle live updates and real-time communication.

The WebSocket endpoint is:

```text
ws://localhost:5000/ws?matchId=demo&since=0
```

The frontend uses the configured API and WebSocket URLs through environment variables.

---

## 11. Technical Decisions and Trade-offs

| Technical Decision        | Reason                                                                          | Trade-off                                                         |
| ------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| React.js                  | Component-based frontend development and reusable UI.                           | Requires client-side state management for live updates.           |
| Node.js and Express       | JavaScript-based backend with a lightweight API structure.                      | Requires careful organization as application complexity grows.    |
| MySQL                     | Relational persistence for matches, users, predictions and records.             | Schema changes require migration management.                      |
| Prisma ORM                | Type-safe database access and schema management.                                | Adds an ORM abstraction over SQL.                                 |
| Native WebSockets         | Enables low-latency, server-pushed match updates.                               | Requires connection management and reconnection handling.         |
| JWT authentication        | Supports stateless API authentication.                                          | Token lifecycle and secure storage require attention.             |
| Google Gemini API         | Provides AI-powered commentary and question answering.                          | Depends on external API availability, quota and response quality. |
| Deterministic AI fallback | Keeps AI-related features usable when generation fails.                         | Fallback responses are less flexible than generated responses.    |
| Automated ODI simulator   | Demonstrates live match updates without requiring a real cricket data provider. | Simulated match events are not actual live cricket data.          |
| Cycle-based match records | Preserves historical match and prediction data.                                 | Adds cycle-related state and query complexity.                    |

---

## 12. Testing and Validation

The project includes backend testing and local integration validation.

Verified checks include:

- Backend prediction service tests using the Node.js built-in test runner.
- 11 prediction service tests passing.
- Frontend production build completing successfully.
- REST API and match simulation validation.
- WebSocket live update and reconnect validation.
- Local WebSocket test with 50 simultaneous clients, all receiving the test event.
- Simulator pause and resume validation.
- Chat moderation and rate-limiting validation.
- AI fallback handling.

These results represent local development and testing, not a production load test.

---

## 13. Scalability Considerations and Future Improvements

The current implementation is designed as a working full-stack application and demonstration platform.

The following are future production-scaling considerations, not currently implemented features:

- Redis-based shared state and caching.
- Distributed WebSocket infrastructure.
- Message queues for asynchronous processing.
- Horizontal backend scaling and load balancing.
- Centralized logging and monitoring.
- Automated deployment pipelines.
- Production-grade observability and performance testing.
- Integration with an external live cricket data provider.

---

## 14. Conclusion

Krikbuzz Live demonstrates the integration of full-stack web development, relational database design, real-time communication, automated match simulation and generative AI.

The architecture separates frontend presentation, backend business logic, database persistence, real-time communication and external AI services.

The project provides a foundation for an interactive cricket platform while documenting the technical decisions, trade-offs and future improvements required for production-scale deployment.
