# 🃏 29 Card Game

A private online multiplayer Android game based on the traditional Indian card game **29 (Twenty-Nine)**.

Built for friends to play together from anywhere, with private rooms, personalized computer players, intelligent learning, and persistent scorecards.

## ✨ Features

- Online multiplayer with four seats
- Private rooms with six-character room codes
- Counterclockwise gameplay
- Customizable seating arrangements
- Secure player profiles
- Computer players that learn individual playing styles
- Play for Me assistance
- Automatic game saving and reconnection
- Detailed match history and scorecards
- Emoji reactions, sound effects and haptic feedback

## 👥 Player Profiles

The game supports six dedicated player profiles.

- Tintin
- Saahil
- Raj
- Sayan
- Rax
- Bhola

Each player sets a personal security question and answer on their first login.

Security answers are stored using salted hashes. Five incorrect attempts lock the profile for ten minutes.

## 🎮 Game Rules

### Card Rankings

| Card | Points |
|------|--------|
| J | 3 |
| 9 | 2 |
| A | 1 |
| 10 | 1 |
| K | 0 |
| Q | 0 |
| 8 | 0 |
| 7 | 0 |

- 32 cards in total.
- 28 available card points.
- No additional point for the last trick.
- Four players divided into two partnerships.
- Partners sit opposite each other.
- Gameplay proceeds counterclockwise.

### Bidding

- Each player initially receives four cards.
- Bidding starts at 16 and can reach 28.
- The highest bidder secretly selects the trump suit.
- The remaining four cards are dealt after the applicable Double and Redouble decisions.
- If everyone passes, the cards are redealt.

### Special Rules

| Rule | Description |
|------|-------------|
| Marriage | Holding the King and Queen of trump can adjust the target by four points after the required conditions are met. |
| Double | The defending team can double the stakes. |
| Redouble | The bidding team can raise the stakes to four times the original value. |
| Reverse | Card rankings are reversed while card point values remain unchanged. |

The host can enable or disable these special rules.

In Reverse, the trump suit remains hidden until revealed. Once revealed, it remains visible to all players for the rest of the hand.

### Scoring

| Outcome | Game Points |
|---------|-------------|
| Normal win | +1 |
| Normal loss | -1 |
| Double win | +2 |
| Double loss | -2 |
| Redouble win | +4 |
| Redouble loss | -4 |

A match ends when a team reaches or crosses +6 or -6 game points.

## 🤖 Personalized Computer Players

When only two or three human players are available, the host can initiate a vote to fill the remaining seats with computer players.

- Each human receives one vote per empty seat.
- Ties are resolved randomly.
- Computer players imitate the selected profile's learned playing style.
- Computer players have access only to information available to their own seat.
- A real player can take over their computer-controlled seat after the current hand.

Computer-controlled results do not count towards the imitated player's personal statistics.

## 🧠 Learning System

The server maintains individual learning models for each player.

These models learn from manual decisions involving:

- Card selection
- Bidding
- Trump selection
- Double
- Redouble
- Reverse
- Marriage

The learning system uses feature-based softmax scoring and updates model weights after each hand.

Computer moves, assisted moves and forced decisions are excluded from training.

Prediction accuracy is measured before training on each completed hand.

### Play for Me

The Play for Me feature selects one legal card based on the player's learned behavior, including their individual habits and mistakes.

## 📊 Scorecards

The game maintains statistics for:

- Matches played
- Matches won and lost
- Bid success rate
- Individual hand results
- Trump selection
- Special rules used
- Running game points
- Computer-controlled seats
- Learning model prediction accuracy

## 🛠 Technology Stack

| Component | Technology |
|-----------|------------|
| Android Application | Kotlin + Jetpack Compose |
| Backend | Node.js + TypeScript |
| Real-time Communication | WebSocket |
| Database | PostgreSQL |
| Database Hosting | Neon |
| Server Hosting | Render |
| Learning Models | TypeScript |
| Minimum Android Version | Android 8.0 |

This repository contains the backend server and its automated tests. The Android APK is distributed separately.

## 🏗 Architecture

```text
Android Application
        │
        │ Secure WebSocket (WSS)
        ▼
Render Web Service
Node.js + TypeScript
        │
        │ PostgreSQL
        ▼
Neon Database
```

The server is authoritative and handles:

- Card shuffling and dealing
- Move validation
- Bidding
- Trump management
- Trick resolution
- Score calculation
- Authentication
- Computer player decisions
- Game state persistence

Each player receives only their own cards and public game information.

## 🚀 Deployment

### 1. Create a Neon Database

Create a free PostgreSQL project at:

https://neon.com

Copy the pooled database connection string with TLS enabled.

Database tables are initialized automatically when the server starts.

### 2. Deploy on Render

Create a new Web Service at:

https://render.com

Connect this GitHub repository and configure the following settings.

| Setting | Value |
|---------|-------|
| Runtime | Node |
| Branch | main |
| Root Directory | Leave blank |
| Build Command | npm ci --omit=dev |
| Start Command | npm start |
| Instance Type | Free |

### 3. Environment Variables

Configure the following environment variables in the Render Dashboard.

| Variable | Description |
|----------|-------------|
| DATABASE_URL | Neon PostgreSQL connection string |
| ADMIN_PASSWORD | Private administrator password |
| NODE_VERSION | 24.14.0 |

**Never commit passwords, database credentials or environment secrets to GitHub.**

### 4. Verify Deployment

Open the deployed Render URL in a browser.

A successful deployment returns:

```text
Twenty Nine
```

Enter the deployed Render address in the Android application to connect.

## 💻 Local Development

### Requirements

- Node.js 24
- npm
- PostgreSQL database

### Install Dependencies

```bash
npm ci
```

### Start Server

Configure the required environment variables and run:

```bash
npm start
```

### Run Tests

```bash
npm test
```

### TypeScript Validation

```bash
npm run check
```

## 💾 Data Persistence

Persistent game data is stored in PostgreSQL.

- Player profiles
- Hashed security answers
- Active rooms
- Game states
- Scorecards
- Manual move history
- Learning model weights

Game state is saved after every accepted move so active matches can resume following a server restart.

## ☁️ Free Hosting

The application is designed to operate using Render and Neon free-tier services within their respective usage allowances.

Render may put the server to sleep after a period of inactivity.

The Android application displays **"Waking up the server"** while reconnecting.

## 🔒 Security

- Server-authoritative gameplay
- Salted security answer hashes
- Failed login attempt protection
- Password-protected administrative resets
- Private room codes
- Secure WebSocket connections
- Server-side move validation
- Restricted card visibility

## 📱 Android Application

The Android application is designed for landscape gameplay with a dark green felt table, gold accents, custom playing cards, animations and interactive controls.

The APK is shared privately among the players.

---

## ❤️ About

**29 Card Game**

Six friends. Four seats. Twenty-eight points. Endless rivalry.

Built for private games, friendly competition and unforgettable comebacks.
