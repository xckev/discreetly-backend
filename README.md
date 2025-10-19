# Twilio JWT Token Server

Simple Node.js server to generate Twilio access tokens for the Discreetly iOS app.

## Setup

### 1. Get Twilio Credentials

1. Sign up at [twilio.com](https://www.twilio.com/try-twilio)
2. Go to [Console](https://console.twilio.com/)
3. Note your **Account SID**

### 2. Create API Key

1. Go to [API Keys](https://console.twilio.com/us1/develop/voice/settings/api-keys)
2. Click "Create new API Key"
3. Name it "Discreetly App"
4. Save the **API Key SID** and **API Key Secret**

### 3. Create TwiML App

1. Go to [TwiML Apps](https://console.twilio.com/us1/develop/voice/manage/twiml-apps)
2. Click "Create new TwiML App"
3. Name it "Discreetly"
4. For Voice Request URL, use: `http://your-server.com/voice` (or leave blank for now)
5. Save the **TwiML App SID**

### 4. Install Dependencies

```bash
cd backend
npm install
```

### 5. Configure Environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 6. Run Server

```bash
npm start
```

Server will run on http://localhost:3000

## Deployment

### Deploy to Heroku (Free)

```bash
heroku create discreetly-token-server
git push heroku main
heroku config:set TWILIO_ACCOUNT_SID=your_sid
heroku config:set TWILIO_API_KEY=your_key
heroku config:set TWILIO_API_SECRET=your_secret
heroku config:set TWILIO_TWIML_APP_SID=your_app_sid
```

### Deploy to Render (Free)

1. Push to GitHub
2. Go to [Render](https://render.com)
3. Create new "Web Service"
4. Connect your repo
5. Add environment variables
6. Deploy

### Deploy to Railway (Free)

1. Go to [Railway](https://railway.app)
2. New Project → Deploy from GitHub
3. Add environment variables
4. Deploy

## Usage

### Get Token

```bash
curl http://localhost:3000/token?identity=user123
```

Response:
```json
{
  "identity": "user123",
  "token": "eyJ0eXAiOiJKV1QiLCJhbGc..."
}
```

### Update iOS App

In your iOS app, update TwilioService to fetch tokens from your server:

```swift
let url = URL(string: "https://your-server.com/token?identity=user123")!
let (data, _) = try await URLSession.shared.data(from: url)
let response = try JSONDecoder().decode(TokenResponse.self, from: data)
let token = response.token
```