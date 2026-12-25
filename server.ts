import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Simple in-memory sliding-window rate limiter per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

function getClientKey(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

// Server-side Pakistani anti-circumvention chat moderation engine
interface ModerationResult {
  status: 'clean' | 'flagged' | 'blocked';
  reason: string;
  categories: string[];
  severity: 'none' | 'low' | 'high';
}

const PHONE_REGEXES = [
  /(?:\+92|0092|92)[\s\-._]*3\d{2}[\s\-._]*\d{7}\b/i,
  /\b0[\s\-._]*3\d{2}[\s\-._]*\d{3}[\s\-._]*\d{4}\b/i,
  /\b03\d{9}\b/,
  /(?:\+?\d[\s\-._]*){10,13}/,
];

const SPELLED_DIGITS_MAP: Record<string, string> = {
  zero: '0', one: '1', two: '2', three: '3', four: '4',
  five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  sifr: '0', aik: '1', ek: '1', do: '2', teen: '3', char: '4',
  paanch: '5', panch: '5', che: '6', chhe: '6', saat: '7', aath: '8', nau: '9',
};

const WHATSAPP_PATTERN = /\b(whatsapp|what's\s*app|watsapp|wa\.me|call\s*me|text\s*me|contact\s*me\s*on|telegram|t\.me|signal\s*app|viber|imo\s*number|my\s*number|phone\s*number|cell\s*number|raabta|rabta|numbr|nmbr)\b/i;
const PAYMENT_BYPASS_PATTERN = /\b(jazz\s*cash\s*me|easypaisa\s*me|easy\s*paisa\s*me|send\s*direct|direct\s*transfer|outside\s*baza?rpk|off[\s-]?platform|without\s*escrow|skip\s*escrow|pay\s*me\s*directly|iban|pk\d{2}[a-z]{4}\d{16}|sadapay|nayapay)\b/i;
const SUSPICIOUS_URL_PATTERN = /(https?:\/\/|www\.|bit\.ly|tinyurl\.com|t\.co|rb\.gy|wa\.me|t\.me|forms\.gle|linktr\.ee)/i;
const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;

function normalizeSpelledDigits(text: string): string {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((tok) => SPELLED_DIGITS_MAP[tok] ?? tok)
    .join('');
}

function moderateChatMessage(rawText: string): ModerationResult {
  const text = rawText.trim();
  const categories: string[] = [];
  const reasons: string[] = [];
  let highSeverity = false;

  const compactDigits = text.replace(/[^0-9]/g, '');
  const spelledNormalized = normalizeSpelledDigits(text);

  if (PHONE_REGEXES.some((rx) => rx.test(text)) || /03\d{9}/.test(compactDigits) || /03\d{9}/.test(spelledNormalized)) {
    categories.push('phone_number');
    reasons.push('Phone numbers cannot be shared in chat');
    highSeverity = true;
  }

  if (EMAIL_PATTERN.test(text)) {
    categories.push('email');
    reasons.push('External email addresses are restricted');
    highSeverity = true;
  }

  if (SUSPICIOUS_URL_PATTERN.test(text)) {
    categories.push('external_url');
    reasons.push('External links and shorteners are not allowed');
    highSeverity = true;
  }

  if (PAYMENT_BYPASS_PATTERN.test(text)) {
    categories.push('payment_bypass');
    reasons.push('Off-platform payment requests bypass Buyer Protection');
    highSeverity = true;
  }

  if (WHATSAPP_PATTERN.test(text)) {
    categories.push('off_platform_contact');
    reasons.push('Possible attempt to move conversation off BazarPk');
  }

  if (highSeverity) {
    return {
      status: 'blocked',
      reason: reasons.join('; ') + '. Keep all communication and transactions inside BazarPk.',
      categories,
      severity: 'high',
    };
  }

  if (categories.length > 0) {
    return {
      status: 'flagged',
      reason: 'Reminder: Keep contact and payment inside BazarPk so your order remains protected.',
      categories,
      severity: 'low',
    };
  }

  return {
    status: 'clean',
    reason: '',
    categories: [],
    severity: 'none',
  };
}

// Shipping quote matrix for Pakistani couriers
function calculateShippingQuote(originCity: string, destCity: string, weightKg: number, declaredValuePkr: number) {
  const sameCity = originCity.trim().toLowerCase() === destCity.trim().toLowerCase();
  const isLahoreLocal = originCity.trim().toLowerCase() === 'lahore' && destCity.trim().toLowerCase() === 'lahore';
  const clampedWeight = Math.min(Math.max(weightKg || 1, 0.5), 50);
  const extraKg = Math.max(0, Math.ceil(clampedWeight - 1));
  const insurance = declaredValuePkr > 25000 ? Math.round(declaredValuePkr * 0.005) : 0;

  const quotes = [
    {
      courier: 'TCS Express',
      code: 'tcs',
      etaDays: sameCity ? '1 business day' : '2–3 business days',
      feePkr: (sameCity ? 260 : 420) + extraKg * (sameCity ? 110 : 190) + insurance,
      trackingSupported: true,
      codEligible: true,
      apiStatus: 'provider_credentials_pending',
    },
    {
      courier: 'Leopards Courier',
      code: 'leopards',
      etaDays: sameCity ? '1–2 business days' : '2–4 business days',
      feePkr: (sameCity ? 230 : 380) + extraKg * (sameCity ? 95 : 170) + insurance,
      trackingSupported: true,
      codEligible: true,
      apiStatus: 'provider_credentials_pending',
    },
    {
      courier: 'Trax Logistics',
      code: 'trax',
      etaDays: sameCity ? '1 business day' : '3–4 business days',
      feePkr: (sameCity ? 220 : 350) + extraKg * (sameCity ? 90 : 155) + insurance,
      trackingSupported: true,
      codEligible: true,
      apiStatus: 'provider_credentials_pending',
    },
  ];

  if (isLahoreLocal) {
    quotes.unshift({
      courier: 'Lahore Verified Local Meetup / Rider',
      code: 'lahore_local',
      etaDays: 'Same day (scheduled)',
      feePkr: 0,
      trackingSupported: false,
      codEligible: true,
      apiStatus: 'active_in_lahore',
    });
  }

  return quotes;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '6mb' }));

// Security headers (omitting X-Frame-Options because AI Studio runs inside an iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve validated uploaded images safely
app.get('/uploads/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  if (!/^[a-zA-Z0-9\-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// Built-in image/receipt upload route (validates MIME + magic bytes + size)
const uploadSchema = z.object({
  dataUrl: z.string().min(32).max(6_000_000),
  purpose: z.enum(['listing', 'receipt', 'announcement', 'avatar', 'chat']).default('listing'),
});

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

app.post('/api/upload', (req, res) => {
  const ip = getClientKey(req);
  if (!checkRateLimit(`upload:${ip}`, 30, 60_000)) {
    res.status(429).json({ error: 'Too many uploads. Please wait a minute.' });
    return;
  }
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid upload payload.' });
    return;
  }
  const match = parsed.data.dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
    return;
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    res.status(413).json({ error: 'Image must be 4 MB or smaller.' });
    return;
  }
  const ext = detectImageExtension(buffer);
  if (!ext) {
    res.status(400).json({ error: 'File content does not match a valid image format.' });
    return;
  }
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const outPath = path.resolve(UPLOADS_DIR, fileName);
  if (!outPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid path.' });
    return;
  }
  fs.writeFileSync(outPath, buffer);
  res.status(201).json({ url: `/uploads/${fileName}`, sizeBytes: buffer.length, format: ext });
});

// Chat moderation check endpoint
const moderateSchema = z.object({
  text: z.string().min(1).max(1500),
});

app.post('/api/moderate-message', (req, res) => {
  const ip = getClientKey(req);
  if (!checkRateLimit(`mod:${ip}`, 60, 60_000)) {
    res.status(429).json({ error: 'Rate limit exceeded.' });
    return;
  }
  const parsed = moderateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message text is required (max 1500 characters).' });
    return;
  }
  res.json(moderateChatMessage(parsed.data.text));
});

// Shipping fee calculation endpoint
const shippingSchema = z.object({
  originCity: z.string().min(2).max(60).default('Lahore'),
  destCity: z.string().min(2).max(60).default('Lahore'),
  weightKg: z.number().min(0.1).max(50).default(1),
  declaredValuePkr: z.number().min(0).max(500_000_000).default(0),
});

app.post('/api/shipping/quote', (req, res) => {
  const parsed = shippingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid shipping quote parameters.' });
    return;
  }
  const { originCity, destCity, weightKg, declaredValuePkr } = parsed.data;
  res.json({
    originCity,
    destCity,
    quotes: calculateShippingQuote(originCity, destCity, weightKg, declaredValuePkr),
  });
});

// Server-side auction bid pre-validation
const bidCheckSchema = z.object({
  listingId: z.string().min(1).max(128),
  sellerId: z.string().min(1).max(128),
  bidderId: z.string().min(1).max(128),
  amountPkr: z.number().positive(),
  currentBidPkr: z.number().min(0),
  startingBidPkr: z.number().min(0),
  auctionEndsAt: z.string().min(4).max(40),
  auctionStatus: z.enum(['live', 'ended', 'sold', 'none']),
});

app.post('/api/auctions/validate-bid', (req, res) => {
  const ip = getClientKey(req);
  if (!checkRateLimit(`bid:${ip}`, 40, 60_000)) {
    res.status(429).json({ valid: false, error: 'Too many bid attempts. Slow down.' });
    return;
  }
  const parsed = bidCheckSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ valid: false, error: 'Invalid bid payload.' });
    return;
  }
  const d = parsed.data;
  if (d.auctionStatus !== 'live') {
    res.status(409).json({ valid: false, error: 'This auction is no longer accepting bids.' });
    return;
  }
  if (Date.now() >= Date.parse(d.auctionEndsAt)) {
    res.status(409).json({ valid: false, error: 'This auction has already ended.' });
    return;
  }
  if (d.bidderId === d.sellerId) {
    res.status(403).json({ valid: false, error: 'Sellers cannot place bids on their own listings.' });
    return;
  }
  const minRequired = d.currentBidPkr > 0 ? d.currentBidPkr + 100 : d.startingBidPkr;
  if (d.amountPkr < minRequired) {
    res.status(400).json({
      valid: false,
      error: `Bid must be at least PKR ${minRequired.toLocaleString('en-PK')}.`,
      minRequiredPkr: minRequired,
    });
    return;
  }
  res.json({ valid: true, serverTimestamp: new Date().toISOString() });
});

// Integration readiness check (no secret values exposed)
app.get('/api/integrations/status', (_req, res) => {
  res.json({
    jazzcash: Boolean(process.env.JAZZCASH_MERCHANT_ID && process.env.JAZZCASH_PASSWORD),
    easypaisa: Boolean(process.env.EASYPAISA_STORE_ID && process.env.EASYPAISA_HASH_KEY),
    kycProvider: Boolean(process.env.KYC_PROVIDER_API_URL && process.env.KYC_PROVIDER_API_KEY),
    tcs: Boolean(process.env.TCS_API_KEY),
    leopards: Boolean(process.env.LEOPARDS_API_KEY),
    trax: Boolean(process.env.TRAX_API_KEY),
    escrowCustody: 'licensed_partner_required',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// HTTP + WebSocket Server for Real-Time Chat, Live Auctions & Notifications
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientMeta {
  rooms: Set<string>;
  userId?: string;
}
const clients = new Map<WebSocket, ClientMeta>();
const roomMembers = new Map<string, Set<WebSocket>>();

function joinRoom(ws: WebSocket, room: string) {
  if (!room || room.length > 160) return;
  const meta = clients.get(ws);
  if (!meta) return;
  meta.rooms.add(room);
  let set = roomMembers.get(room);
  if (!set) {
    set = new Set();
    roomMembers.set(room, set);
  }
  set.add(ws);
}

function leaveAllRooms(ws: WebSocket) {
  const meta = clients.get(ws);
  if (!meta) return;
  for (const room of meta.rooms) {
    const set = roomMembers.get(room);
    if (set) {
      set.delete(ws);
      if (set.size === 0) roomMembers.delete(room);
    }
  }
  meta.rooms.clear();
}

function broadcastToRoom(room: string, payload: Record<string, unknown>, exclude?: WebSocket) {
  const members = roomMembers.get(room);
  if (!members) return;
  const msg = JSON.stringify(payload);
  for (const socket of members) {
    if (socket !== exclude && socket.readyState === WebSocket.OPEN) {
      socket.send(msg);
    }
  }
}

wss.on('connection', (ws) => {
  clients.set(ws, { rooms: new Set() });
  joinRoom(ws, 'global');

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'subscribe' && typeof msg.room === 'string') {
        joinRoom(ws, msg.room);
        ws.send(JSON.stringify({ type: 'subscribed', room: msg.room }));
        return;
      }

      if (msg.type === 'unsubscribe' && typeof msg.room === 'string') {
        const meta = clients.get(ws);
        meta?.rooms.delete(msg.room);
        roomMembers.get(msg.room)?.delete(ws);
        return;
      }

      if (msg.type === 'chat:message' && typeof msg.threadId === 'string') {
        broadcastToRoom(`thread:${msg.threadId}`, {
          type: 'chat:message',
          threadId: msg.threadId,
          message: msg.message,
        }, ws);
        if (typeof msg.recipientId === 'string') {
          broadcastToRoom(`user:${msg.recipientId}`, {
            type: 'notification:new',
            title: 'New message on BazarPk',
            body: 'You received a new reply in your inbox.',
            linkView: 'messages',
          });
        }
        return;
      }

      if (msg.type === 'auction:bid' && typeof msg.listingId === 'string') {
        broadcastToRoom('global', {
          type: 'auction:bid',
          listingId: msg.listingId,
          amountPkr: msg.amountPkr,
          bidderName: msg.bidderName,
          bidCount: msg.bidCount,
          serverTime: new Date().toISOString(),
        });
        return;
      }

      if (msg.type === 'announcement:updated') {
        broadcastToRoom('global', { type: 'announcement:updated', at: new Date().toISOString() });
        return;
      }

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', time: Date.now() }));
      }
    } catch {
      // Ignore malformed payloads
    }
  });

  ws.on('close', () => {
    leaveAllRooms(ws);
    clients.delete(ws);
  });
});

// Mount Vite in development or static dist in production
async function start() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BazarPk server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start BazarPk server:', err);
  process.exit(1);
});
