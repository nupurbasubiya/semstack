import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  hashPassword,
  publicUser,
  store,
  StoredUser,
  UPLOAD_DIR,
  verifyPassword,
} from './server/store';
import { NoteStatus, ReportStatus, UserRole } from './src/types';

dotenv.config();

const PORT = 3000;
const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
const SESSION_COOKIE_NAME = 'semstack_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Session signing key from env or secure runtime fallback
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface SessionPayload {
  uid: string;
  exp: number;
}

function signSessionToken(uid: string): string {
  const payload: SessionPayload = {
    uid,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.uid || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  return null;
}

function setSessionCookie(res: Response, token: string) {
  // Emit HttpOnly; Secure; SameSite=None; Partitioned for iframe compatibility
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const user = store.findUserById(payload.uid);
      if (user) {
        req.currentUser = user;
      }
    }
  }
  next();
}

function requireCsrfHeader(req: Request, res: Response, next: NextFunction) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const hasCustomHeader = req.headers['x-requested-with'] === 'SemStack-Client';
    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
    if (!hasCustomHeader && !hasBearer) {
      res.status(403).json({ error: 'Missing required CSRF protection header.' });
      return;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.currentUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.currentUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.currentUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function resolveUploadPath(storagePath: string): string | null {
  const safeName = path.basename(storagePath);
  if (!safeName || safeName !== storagePath) return null;
  const resolved = path.resolve(UPLOAD_DIR, safeName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) return null;
  return resolved;
}

function isPdfMagicHeader(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime =
      file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdfMime || !isPdfExt) {
      cb(new Error('Only valid PDF files (.pdf) are allowed.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', attachUser);
  app.use('/api', requireCsrfHeader);

  // --- HEALTH & STATS ---
  app.get('/api/stats', (_req, res) => {
    const state = store.getState();
    const approved = state.notes.filter((n) => n.status === 'APPROVED');
    const totalDownloads = approved.reduce((sum, n) => sum + (n.downloadCount || 0), 0);
    const contributors = new Set(approved.map((n) => n.uploaderId)).size;
    const activeSubjects = new Set(approved.map((n) => n.subject)).size;
    res.json({
      approvedNotes: approved.length,
      totalDownloads,
      contributors,
      activeSubjects,
    });
  });

  // --- AUTHENTICATION ---
  app.get('/api/auth/status', (req: AuthedRequest, res) => {
    const state = store.getState();
    res.json({
      adminClaimed: state.adminClaimed,
      requiresBootstrapSecret: Boolean(process.env.ADMIN_BOOTSTRAP_SECRET?.trim()),
      user: req.currentUser ? publicUser(req.currentUser) : null,
    });
  });

  app.get('/api/auth/me', (req: AuthedRequest, res) => {
    if (!req.currentUser) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ user: publicUser(req.currentUser) });
  });

  app.post('/api/auth/register', (req: AuthedRequest, res) => {
    const fullName = sanitizeText(req.body?.fullName, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    // Security: Always assign STUDENT role on public registration; ignore any client-supplied role.
    const newUser: StoredUser = {
      uid: `usr-${crypto.randomUUID()}`,
      fullName,
      email,
      passwordHash: hashPassword(password),
      role: 'STUDENT',
      createdAt: new Date().toISOString(),
    };

    const state = store.getState();
    state.users.push(newUser);
    store.save();
    store.logActivity({
      actorId: newUser.uid,
      actorName: newUser.fullName,
      action: 'USER_REGISTERED',
      targetType: 'USER',
      targetId: newUser.uid,
      summary: `${newUser.fullName} registered as a Student.`,
    });

    const token = signSessionToken(newUser.uid);
    setSessionCookie(res, token);
    res.status(201).json({ user: publicUser(newUser), token });
  });

  app.post('/api/auth/claim-admin', (req: AuthedRequest, res) => {
    const state = store.getState();
    if (state.adminClaimed) {
      res.status(403).json({
        error: 'Initial Administrator has already been claimed. Contact an existing Admin.',
      });
      return;
    }

    const expectedSecret = process.env.ADMIN_BOOTSTRAP_SECRET?.trim();
    if (expectedSecret) {
      const provided = typeof req.body?.bootstrapSecret === 'string' ? req.body.bootstrapSecret.trim() : '';
      const a = Buffer.from(provided);
      const b = Buffer.from(expectedSecret);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: 'Invalid Administrator bootstrap passcode.' });
        return;
      }
    }

    const fullName = sanitizeText(req.body?.fullName, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2 || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({
        error: 'Provide valid full name, email, and password (minimum 8 characters).',
      });
      return;
    }

    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const adminUser: StoredUser = {
      uid: `usr-${crypto.randomUUID()}`,
      fullName,
      email,
      passwordHash: hashPassword(password),
      role: 'ADMIN',
      createdAt: new Date().toISOString(),
    };

    state.users.push(adminUser);
    state.adminClaimed = true;
    store.save();
    store.logActivity({
      actorId: adminUser.uid,
      actorName: adminUser.fullName,
      action: 'ADMIN_CLAIMED',
      targetType: 'AUTH',
      targetId: adminUser.uid,
      summary: `${adminUser.fullName} claimed the initial Administrator account.`,
    });

    const token = signSessionToken(adminUser.uid);
    setSessionCookie(res, token);
    res.status(201).json({ user: publicUser(adminUser), token });
  });

  app.post('/api/auth/login', (req: AuthedRequest, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = store.findUserByEmail(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user.uid);
    setSessionCookie(res, token);
    res.json({ user: publicUser(user), token });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const state = store.getState();
    const user = store.findUserByEmail(email);
    if (user) {
      const existingPending = state.passwordResets.find(
        (r) => r.userId === user.uid && r.status === 'PENDING'
      );
      if (!existingPending) {
        state.passwordResets.unshift({
          id: `rst-${crypto.randomUUID()}`,
          userId: user.uid,
          email: user.email,
          fullName: user.fullName,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        });
        store.save();
        store.logActivity({
          actorId: user.uid,
          actorName: user.fullName,
          action: 'PASSWORD_RESET_REQUESTED',
          targetType: 'AUTH',
          targetId: user.uid,
          summary: `Password recovery requested for ${user.email}.`,
        });
      }
    }

    // Never reveal whether an email is registered
    res.json({
      message:
        'If an account matches that email, a password recovery request has been logged for your platform administrator.',
    });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const fullName = sanitizeText(req.body?.fullName, 80);
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    user.fullName = fullName;
    // Propagate updated display name on user's notes
    const state = store.getState();
    for (const note of state.notes) {
      if (note.uploaderId === user.uid) {
        note.uploaderName = fullName;
      }
    }
    store.save();
    res.json({ user: publicUser(user) });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!verifyPassword(currentPassword, user.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    store.save();
    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // --- PUBLIC & STUDENT NOTES ---
  app.get('/api/notes', (req: AuthedRequest, res) => {
    const state = store.getState();
    let list = state.notes.filter((n) => n.status === 'APPROVED');

    const q = sanitizeText(req.query.q, 120).toLowerCase();
    const course = sanitizeText(req.query.course, 100);
    const semester = sanitizeText(req.query.semester, 40);
    const subject = sanitizeText(req.query.subject, 100);
    const unit = sanitizeText(req.query.unit, 40);
    const sort = req.query.sort === 'popular' ? 'popular' : 'newest';

    if (q) {
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.subject.toLowerCase().includes(q) ||
          n.description.toLowerCase().includes(q) ||
          n.course.toLowerCase().includes(q)
      );
    }
    if (course && course !== 'ALL') {
      list = list.filter((n) => n.course === course);
    }
    if (semester && semester !== 'ALL') {
      list = list.filter((n) => n.semester === semester);
    }
    if (subject && subject !== 'ALL') {
      list = list.filter((n) => n.subject === subject);
    }
    if (unit && unit !== 'ALL') {
      list = list.filter((n) => n.unit === unit);
    }

    list = [...list].sort((a, b) => {
      if (sort === 'popular') {
        return b.downloadCount - a.downloadCount || b.createdAt.localeCompare(a.createdAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });

    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const pageSize = Math.min(24, Math.max(1, Number.parseInt(String(req.query.limit || '9'), 10) || 9));
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const items = list.slice(start, start + pageSize);

    // Filter facets from all approved notes
    const allApproved = state.notes.filter((n) => n.status === 'APPROVED');
    const facets = {
      courses: Array.from(new Set(allApproved.map((n) => n.course))).sort(),
      semesters: Array.from(new Set(allApproved.map((n) => n.semester))).sort(),
      subjects: Array.from(new Set(allApproved.map((n) => n.subject))).sort(),
      units: Array.from(new Set(allApproved.map((n) => n.unit))).sort(),
    };

    res.json({
      items,
      total,
      page: safePage,
      pageSize,
      totalPages,
      facets,
    });
  });

  app.get('/api/notes/:id', (req: AuthedRequest, res) => {
    const state = store.getState();
    const note = state.notes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const user = req.currentUser;
    const canViewUnpublished =
      user &&
      (user.uid === note.uploaderId || user.role === 'REVIEWER' || user.role === 'ADMIN');

    if (note.status !== 'APPROVED' && !canViewUnpublished) {
      res.status(403).json({ error: 'This note is not publicly available.' });
      return;
    }

    const isBookmarked = user
      ? state.bookmarks.some((b) => b.userId === user.uid && b.noteId === note.id)
      : false;

    res.json({ note, isBookmarked });
  });

  app.get('/api/notes/:id/file', (req: AuthedRequest, res) => {
    const state = store.getState();
    const note = state.notes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const user = req.currentUser;
    const canViewUnpublished =
      user &&
      (user.uid === note.uploaderId || user.role === 'REVIEWER' || user.role === 'ADMIN');

    if (note.status !== 'APPROVED' && !canViewUnpublished) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const resolvedPath = resolveUploadPath(note.storagePath);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'PDF file could not be found on server.' });
      return;
    }

    const isDownload = req.query.download === '1';
    if (isDownload && note.status === 'APPROVED') {
      note.downloadCount = (note.downloadCount || 0) + 1;
      if (user) {
        state.downloads.unshift({
          id: `dl-${crypto.randomUUID()}`,
          userId: user.uid,
          noteId: note.id,
          downloadedAt: new Date().toISOString(),
        });
        if (state.downloads.length > 500) {
          state.downloads = state.downloads.slice(0, 500);
        }
      }
      store.save();
    }

    const safeFileName = note.fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'note.pdf';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${safeFileName}"`
    );
    fs.createReadStream(resolvedPath).pipe(res);
  });

  app.post(
    '/api/notes',
    requireAuth,
    (req: AuthedRequest, res: Response, next: NextFunction) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({ error: 'PDF file exceeds the 15 MB size limit.' });
            return;
          }
          res.status(400).json({ error: err.message || 'Invalid file upload.' });
          return;
        }
        next();
      });
    },
    (req: AuthedRequest, res: Response) => {
      const user = req.currentUser!;
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'A PDF file is required.' });
        return;
      }

      if (!isPdfMagicHeader(file.buffer)) {
        res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
        return;
      }

      const title = sanitizeText(req.body?.title, 140);
      const description = sanitizeText(req.body?.description, 1200);
      const course = sanitizeText(req.body?.course, 100);
      const subject = sanitizeText(req.body?.subject, 100);
      const semester = sanitizeText(req.body?.semester, 40);
      const unit = sanitizeText(req.body?.unit, 40);

      if (title.length < 4 || description.length < 15 || !course || !subject || !semester || !unit) {
        res.status(400).json({
          error:
            'Please provide a title (min 4 chars), description (min 15 chars), course, semester, subject, and unit.',
        });
        return;
      }

      const noteId = `note-${crypto.randomUUID()}`;
      const storagePath = `${noteId}.pdf`;
      const resolvedPath = resolveUploadPath(storagePath);
      if (!resolvedPath) {
        res.status(500).json({ error: 'Failed to store uploaded file.' });
        return;
      }

      fs.writeFileSync(resolvedPath, file.buffer);
      const now = new Date().toISOString();

      // Security: Uploaded notes MUST always start in PENDING status
      const newNote = {
        id: noteId,
        uploaderId: user.uid,
        uploaderName: user.fullName,
        title,
        description,
        course,
        subject,
        semester,
        unit,
        fileUrl: `/api/notes/${noteId}/file`,
        storagePath,
        fileName: path.basename(file.originalname) || `${noteId}.pdf`,
        fileSizeBytes: file.size,
        status: 'PENDING' as NoteStatus,
        createdAt: now,
        updatedAt: now,
        downloadCount: 0,
        rejectionReason: null,
        reviewedBy: null,
        reviewedAt: null,
      };

      const state = store.getState();
      state.notes.unshift(newNote);
      store.save();
      store.logActivity({
        actorId: user.uid,
        actorName: user.fullName,
        action: 'NOTE_SUBMITTED',
        targetType: 'NOTE',
        targetId: newNote.id,
        summary: `${user.fullName} submitted "${newNote.title}" for review.`,
      });

      res.status(201).json({ note: newNote });
    }
  );

  app.delete('/api/notes/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const state = store.getState();
    const idx = state.notes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const note = state.notes[idx];
    const isOwner = note.uploaderId === user.uid;
    const isAdmin = user.role === 'ADMIN';
    if (!isAdmin && (!isOwner || note.status === 'APPROVED')) {
      res.status(403).json({
        error: 'Only administrators can delete approved notes. You can delete your own pending or rejected submissions.',
      });
      return;
    }

    const resolved = resolveUploadPath(note.storagePath);
    if (resolved && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }

    state.notes.splice(idx, 1);
    state.bookmarks = state.bookmarks.filter((b) => b.noteId !== note.id);
    state.reports = state.reports.filter((r) => r.noteId !== note.id);
    store.save();
    store.logActivity({
      actorId: user.uid,
      actorName: user.fullName,
      action: 'NOTE_DELETED',
      targetType: 'NOTE',
      targetId: note.id,
      summary: `${user.fullName} deleted note "${note.title}".`,
    });

    res.json({ ok: true });
  });

  // --- STUDENT LIBRARY, BOOKMARKS & REPORTS ---
  app.get('/api/library', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const state = store.getState();

    const bookmarkedIds = new Set(
      state.bookmarks.filter((b) => b.userId === user.uid).map((b) => b.noteId)
    );
    const bookmarks = state.notes.filter(
      (n) => bookmarkedIds.has(n.id) && n.status === 'APPROVED'
    );

    const uploads = state.notes
      .filter((n) => n.uploaderId === user.uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const downloads = state.downloads
      .filter((d) => d.userId === user.uid)
      .slice(0, 50)
      .map((d) => ({
        ...d,
        note: state.notes.find((n) => n.id === d.noteId) || null,
      }))
      .filter((d) => d.note !== null);

    res.json({ bookmarks, uploads, downloads });
  });

  app.post('/api/bookmarks/:noteId', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const state = store.getState();
    const note = state.notes.find((n) => n.id === req.params.noteId && n.status === 'APPROVED');
    if (!note) {
      res.status(404).json({ error: 'Approved note not found.' });
      return;
    }

    const existingIdx = state.bookmarks.findIndex(
      (b) => b.userId === user.uid && b.noteId === note.id
    );
    if (existingIdx !== -1) {
      state.bookmarks.splice(existingIdx, 1);
      store.save();
      res.json({ bookmarked: false });
      return;
    }

    state.bookmarks.unshift({
      id: `bm-${crypto.randomUUID()}`,
      userId: user.uid,
      noteId: note.id,
      createdAt: new Date().toISOString(),
    });
    store.save();
    res.json({ bookmarked: true });
  });

  app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const noteId = sanitizeText(req.body?.noteId, 120);
    const reason = sanitizeText(req.body?.reason, 500);

    if (!noteId || reason.length < 10) {
      res.status(400).json({ error: 'Please provide a clear report reason (minimum 10 characters).' });
      return;
    }

    const state = store.getState();
    const note = state.notes.find((n) => n.id === noteId && n.status === 'APPROVED');
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const duplicateOpen = state.reports.find(
      (r) => r.userId === user.uid && r.noteId === noteId && r.status === 'OPEN'
    );
    if (duplicateOpen) {
      res.status(409).json({ error: 'You already have an open report for this note.' });
      return;
    }

    const now = new Date().toISOString();
    const report = {
      id: `rep-${crypto.randomUUID()}`,
      userId: user.uid,
      reporterName: user.fullName,
      noteId: note.id,
      noteTitle: note.title,
      reason,
      status: 'OPEN' as ReportStatus,
      resolutionNote: null,
      resolvedBy: null,
      createdAt: now,
      updatedAt: now,
    };

    state.reports.unshift(report);
    store.save();
    store.logActivity({
      actorId: user.uid,
      actorName: user.fullName,
      action: 'NOTE_REPORTED',
      targetType: 'REPORT',
      targetId: report.id,
      summary: `${user.fullName} reported "${note.title}".`,
    });

    res.status(201).json({ report });
  });

  // --- REVIEWER DASHBOARD ---
  app.get('/api/review/notes', requireRole(['REVIEWER', 'ADMIN']), (_req, res) => {
    const state = store.getState();
    const pending = state.notes
      .filter((n) => n.status === 'PENDING')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const reviewed = state.notes
      .filter((n) => n.status === 'APPROVED' || n.status === 'REJECTED')
      .sort((a, b) => (b.reviewedAt || b.updatedAt).localeCompare(a.reviewedAt || a.updatedAt));
    res.json({ pending, reviewed });
  });

  app.post('/api/review/notes/:id/approve', requireRole(['REVIEWER', 'ADMIN']), (req: AuthedRequest, res) => {
    const reviewer = req.currentUser!;
    const state = store.getState();
    const note = state.notes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const now = new Date().toISOString();
    note.status = 'APPROVED';
    note.rejectionReason = null;
    note.reviewedBy = reviewer.fullName;
    note.reviewedAt = now;
    note.updatedAt = now;
    store.save();
    store.logActivity({
      actorId: reviewer.uid,
      actorName: reviewer.fullName,
      action: 'NOTE_APPROVED',
      targetType: 'NOTE',
      targetId: note.id,
      summary: `${reviewer.fullName} approved "${note.title}".`,
    });

    res.json({ note });
  });

  app.post('/api/review/notes/:id/reject', requireRole(['REVIEWER', 'ADMIN']), (req: AuthedRequest, res) => {
    const reviewer = req.currentUser!;
    const reason = sanitizeText(req.body?.rejectionReason, 600);
    if (reason.length < 10) {
      res.status(400).json({
        error: 'A rejection reason of at least 10 characters is mandatory.',
      });
      return;
    }

    const state = store.getState();
    const note = state.notes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const now = new Date().toISOString();
    note.status = 'REJECTED';
    note.rejectionReason = reason;
    note.reviewedBy = reviewer.fullName;
    note.reviewedAt = now;
    note.updatedAt = now;
    store.save();
    store.logActivity({
      actorId: reviewer.uid,
      actorName: reviewer.fullName,
      action: 'NOTE_REJECTED',
      targetType: 'NOTE',
      targetId: note.id,
      summary: `${reviewer.fullName} rejected "${note.title}".`,
    });

    res.json({ note });
  });

  // --- ADMIN DASHBOARD ---
  app.get('/api/admin/overview', requireRole(['ADMIN']), (_req, res) => {
    const state = store.getState();
    const totalDownloads = state.notes.reduce((sum, n) => sum + (n.downloadCount || 0), 0);
    res.json({
      stats: {
        totalUsers: state.users.length,
        reviewers: state.users.filter((u) => u.role === 'REVIEWER').length,
        admins: state.users.filter((u) => u.role === 'ADMIN').length,
        totalNotes: state.notes.length,
        approvedNotes: state.notes.filter((n) => n.status === 'APPROVED').length,
        pendingNotes: state.notes.filter((n) => n.status === 'PENDING').length,
        rejectedNotes: state.notes.filter((n) => n.status === 'REJECTED').length,
        openReports: state.reports.filter((r) => r.status === 'OPEN').length,
        totalDownloads,
      },
      users: state.users.map(publicUser),
      notes: state.notes,
      reports: state.reports,
      activityLogs: state.activityLogs.slice(0, 60),
      passwordResets: state.passwordResets,
    });
  });

  app.patch('/api/admin/users/:uid/role', requireRole(['ADMIN']), (req: AuthedRequest, res) => {
    const admin = req.currentUser!;
    const targetRole = req.body?.role as UserRole;
    if (!['STUDENT', 'REVIEWER', 'ADMIN'].includes(targetRole)) {
      res.status(400).json({ error: 'Invalid role specified.' });
      return;
    }

    const state = store.getState();
    const targetUser = store.findUserById(req.params.uid);
    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (targetUser.role === 'ADMIN' && targetRole !== 'ADMIN') {
      const adminCount = state.users.filter((u) => u.role === 'ADMIN').length;
      if (adminCount <= 1) {
        res.status(400).json({ error: 'Cannot demote the only remaining Administrator.' });
        return;
      }
    }

    const prevRole = targetUser.role;
    store.setUserRole(targetUser.uid, targetRole);
    store.logActivity({
      actorId: admin.uid,
      actorName: admin.fullName,
      action: 'ROLE_UPDATED',
      targetType: 'USER',
      targetId: targetUser.uid,
      summary: `${admin.fullName} changed ${targetUser.fullName}'s role from ${prevRole} to ${targetRole}.`,
    });

    res.json({ user: publicUser(targetUser) });
  });

  app.post('/api/admin/users/:uid/reset-password', requireRole(['ADMIN']), (req: AuthedRequest, res) => {
    const admin = req.currentUser!;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'Temporary password must be 8 to 128 characters.' });
      return;
    }

    const state = store.getState();
    const targetUser = store.findUserById(req.params.uid);
    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    targetUser.passwordHash = hashPassword(newPassword);
    for (const reqItem of state.passwordResets) {
      if (reqItem.userId === targetUser.uid && reqItem.status === 'PENDING') {
        reqItem.status = 'COMPLETED';
      }
    }
    store.save();
    store.logActivity({
      actorId: admin.uid,
      actorName: admin.fullName,
      action: 'ADMIN_PASSWORD_RESET',
      targetType: 'USER',
      targetId: targetUser.uid,
      summary: `${admin.fullName} completed password recovery for ${targetUser.email}.`,
    });

    res.json({ ok: true });
  });

  app.patch('/api/admin/reports/:id', requireRole(['ADMIN']), (req: AuthedRequest, res) => {
    const admin = req.currentUser!;
    const status = req.body?.status as ReportStatus;
    const resolutionNote = sanitizeText(req.body?.resolutionNote, 400);
    const removeNote = Boolean(req.body?.removeNote);

    if (!['RESOLVED', 'DISMISSED'].includes(status)) {
      res.status(400).json({ error: 'Invalid report resolution status.' });
      return;
    }

    const state = store.getState();
    const report = state.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const now = new Date().toISOString();
    report.status = status;
    report.resolutionNote = resolutionNote || null;
    report.resolvedBy = admin.fullName;
    report.updatedAt = now;

    if (removeNote && status === 'RESOLVED') {
      const note = state.notes.find((n) => n.id === report.noteId);
      if (note) {
        note.status = 'REJECTED';
        note.rejectionReason =
          resolutionNote || 'Removed following verified community report review.';
        note.reviewedBy = admin.fullName;
        note.reviewedAt = now;
        note.updatedAt = now;
      }
    }

    store.save();
    store.logActivity({
      actorId: admin.uid,
      actorName: admin.fullName,
      action: `REPORT_${status}`,
      targetType: 'REPORT',
      targetId: report.id,
      summary: `${admin.fullName} marked report on "${report.noteTitle || report.noteId}" as ${status}${removeNote ? ' and unpublished the note' : ''}.`,
    });

    res.json({ report });
  });

  // --- VITE / STATIC FRONTEND SERVING ---
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist/index.html'));
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SemStack server listening on http://localhost:${PORT}`);
  });
}

startServer();
