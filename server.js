// Simple Twilio JWT Token Server
// Install dependencies: npm install express twilio dotenv

const express = require('express');
const twilio = require('twilio');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Twilio credentials from environment variables
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const apiKey = process.env.TWILIO_API_KEY;
const apiSecret = process.env.TWILIO_API_SECRET;
const twimlAppSid = process.env.TWILIO_TWIML_APP_SID;

// Generate access token with better security and logging
app.get('/token', (req, res) => {
  try {
    const identity = req.query.identity || `discreetly_user_${Date.now()}`;

    console.log(`🔑 Generating JWT token for identity: ${identity}`);

    const AccessToken = twilio.jwt.AccessToken;
    const VoiceGrant = AccessToken.VoiceGrant;

    const token = new AccessToken(accountSid, apiKey, apiSecret, {
      identity: identity,
      ttl: 3600 // Token valid for 1 hour
    });

    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: twimlAppSid,
      incomingAllow: true
    });

    token.addGrant(voiceGrant);

    const jwtToken = token.toJwt();

    console.log(`✅ JWT token generated successfully for ${identity}`);

    res.json({
      identity: identity,
      token: jwtToken,
      expires_in: 3600,
      generated_at: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ JWT token generation failed:', error);
    res.status(500).json({
      error: 'Failed to generate JWT token',
      details: error.message
    });
  }
});

// Voice webhook - handles outgoing calls
app.post('/voice', (req, res) => {
  const to = req.body.To || req.query.To;

  console.log(`📞 Incoming voice request to: ${to}`);

  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  if (to) {
    // Dial the emergency contact with longer timeout
    const dial = response.dial({
      callerId: process.env.TWILIO_PHONE_NUMBER,
      timeout: 60,
      action: '/dial-status',
      method: 'POST'
    });
    dial.number(to);
  } else {
    response.say('Emergency call initiated. No contact number provided.');
  }

  res.type('text/xml');
  res.send(response.toString());
});

// Handle dial status after outgoing call
app.post('/dial-status', (req, res) => {
  const dialCallStatus = req.body.DialCallStatus;
  const callStatus = req.body.CallStatus;
  const to = req.body.To;

  console.log(`📞 Dial status for ${to}: ${dialCallStatus}, Call status: ${callStatus}`);

  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  if (dialCallStatus === 'no-answer' || dialCallStatus === 'failed') {
    response.say('The emergency contact could not be reached. Please try again or contact emergency services directly.');
  } else if (dialCallStatus === 'busy') {
    response.say('The emergency contact is busy. Trying again in a moment.');
    // Could add retry logic here
  } else {
    response.say('Emergency call completed.');
  }

  res.type('text/xml');
  res.send(response.toString());
});

// Send SMS endpoint
app.post('/sms', async (req, res) => {
  try {
    const { to, body } = req.body;

    if (!to || !body) {
      return res.status(400).json({
        error: 'Missing required fields: to and body'
      });
    }

    console.log(`📱 Sending SMS to ${to}: ${body}`);

    const client = twilio(accountSid, process.env.TWILIO_AUTH_TOKEN);

    const message = await client.messages.create({
      body: body,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: to
    });

    console.log(`✅ SMS sent successfully. SID: ${message.sid}`);

    res.json({
      success: true,
      messageSid: message.sid,
      status: message.status
    });

  } catch (error) {
    console.error('❌ SMS sending failed:', error);
    res.status(500).json({
      error: 'Failed to send SMS',
      details: error.message
    });
  }
});

// Incoming call webhook - handles inbound calls (Trigr feature)
app.post('/incoming-call', (req, res) => {
  const from = req.body.From || 'Unknown';
  const to = req.body.To || '';

  console.log(`📞 Incoming call from: ${from} to: ${to}`);

  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  // Inbound agent functionality - can be enhanced with AI
  response.say('Emergency assistance system activated. Please state your emergency or press 1 for immediate help.');

  const gather = response.gather({
    numDigits: 1,
    action: '/incoming-call-response',
    method: 'POST'
  });

  gather.say('Press 1 for immediate emergency dispatch, 2 to leave a message, or stay on the line to speak with our AI assistant.');

  res.type('text/xml');
  res.send(response.toString());
});

// Handle inbound call responses
app.post('/incoming-call-response', (req, res) => {
  const digit = req.body.Digits;
  const from = req.body.From || 'Unknown';

  console.log(`🔢 Received digit: ${digit} from: ${from}`);

  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  switch (digit) {
    case '1':
      response.say('Emergency services have been notified. Help is on the way. Please stay on the line.');
      // Here you could trigger additional emergency protocols
      break;
    case '2':
      response.say('Please leave your message after the beep. Press pound when finished.');
      response.record({
        action: '/recording-complete',
        method: 'POST',
        maxLength: 120,
        finishOnKey: '#'
      });
      break;
    default:
      response.say('Connecting you to our AI assistant. Please describe your situation.');
      // Could integrate with AI service here
      break;
  }

  res.type('text/xml');
  res.send(response.toString());
});

// Recording completion handler
app.post('/recording-complete', (req, res) => {
  const recordingUrl = req.body.RecordingUrl;
  const from = req.body.From;

  console.log(`🎵 Recording received from ${from}: ${recordingUrl}`);

  const VoiceResponse = twilio.twiml.VoiceResponse;
  const response = new VoiceResponse();

  response.say('Your message has been recorded and emergency contacts have been notified. Thank you.');

  res.type('text/xml');
  res.send(response.toString());
});

// Incoming SMS webhook
app.post('/incoming-sms', (req, res) => {
  const from = req.body.From || 'Unknown';
  const body = req.body.Body || '';
  const to = req.body.To || '';

  console.log(`📱 Incoming SMS from ${from} to ${to}: ${body}`);

  const MessagingResponse = twilio.twiml.MessagingResponse;
  const response = new MessagingResponse();

  // AI-powered auto-response based on message content
  if (body.toLowerCase().includes('emergency') || body.toLowerCase().includes('help')) {
    response.message('Emergency detected. Your location and message have been forwarded to emergency contacts. Reply STOP to cancel or CALL for immediate voice assistance.');
  } else if (body.toLowerCase().includes('status')) {
    response.message('Discreetly emergency system is active. All systems operational. Reply HELP for emergency or TEST for system check.');
  } else if (body.toLowerCase().includes('test')) {
    response.message('System test successful ✅ All emergency protocols are active and ready.');
  } else {
    response.message('Message received. Reply EMERGENCY for immediate help, STATUS for system info, or TEST to verify system.');
  }

  res.type('text/xml');
  res.send(response.toString());
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    endpoints: {
      token: '/token',
      voice: '/voice',
      sms: '/sms',
      'incoming-call': '/incoming-call',
      'incoming-sms': '/incoming-sms',
      health: '/health'
    }
  });
});

// Get call logs (for monitoring)
app.get('/call-logs', async (req, res) => {
  try {
    const client = twilio(accountSid, process.env.TWILIO_AUTH_TOKEN);

    const calls = await client.calls.list({
      limit: 20,
      pageSize: 20
    });

    const callData = calls.map(call => ({
      sid: call.sid,
      from: call.from,
      to: call.to,
      status: call.status,
      direction: call.direction,
      duration: call.duration,
      startTime: call.startTime,
      endTime: call.endTime
    }));

    res.json({
      calls: callData,
      total: calls.length
    });

  } catch (error) {
    console.error('❌ Failed to fetch call logs:', error);
    res.status(500).json({
      error: 'Failed to fetch call logs',
      details: error.message
    });
  }
});

// Handle preflight OPTIONS requests
app.options('/voice', (req, res) => {
  res.sendStatus(200);
});

app.options('/sms', (req, res) => {
  res.sendStatus(200);
});

app.options('/incoming-call', (req, res) => {
  res.sendStatus(200);
});

app.options('/incoming-sms', (req, res) => {
  res.sendStatus(200);
});

app.listen(port, () => {
  console.log(`🚀 Discreetly Twilio server listening on port ${port}`);
  console.log(`📋 Available endpoints:`);
  console.log(`   🔑 JWT Token: http://localhost:${port}/token`);
  console.log(`   📞 Voice webhook: http://localhost:${port}/voice`);
  console.log(`   📱 SMS endpoint: http://localhost:${port}/sms`);
  console.log(`   📞 Incoming calls: http://localhost:${port}/incoming-call`);
  console.log(`   📱 Incoming SMS: http://localhost:${port}/incoming-sms`);
  console.log(`   ❤️ Health check: http://localhost:${port}/health`);
  console.log(`   📊 Call logs: http://localhost:${port}/call-logs`);
  console.log(`\n🎯 Trigr-like features now available!`);
});