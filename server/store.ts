import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  ActivityLogRecord,
  BookmarkRecord,
  DownloadRecord,
  NoteRecord,
  PasswordResetRequestRecord,
  ReportRecord,
  UserProfile,
  UserRole,
} from '../src/types';
import { buildAcademicPdfBuffer } from './pdfGenerator';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

export interface DatabaseState {
  adminClaimed: boolean;
  users: StoredUser[];
  notes: NoteRecord[];
  bookmarks: BookmarkRecord[];
  reports: ReportRecord[];
  downloads: DownloadRecord[];
  activityLogs: ActivityLogRecord[];
  passwordResets: PasswordResetRequestRecord[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'semstack-db.json');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function publicUser(user: StoredUser): UserProfile {
  return {
    uid: user.uid,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function seedInitialDatabase(): DatabaseState {
  ensureDirs();
  const now = Date.now();
  const iso = (offsetMins: number) => new Date(now - offsetMins * 60_000).toISOString();

  const sampleSpecs = [
    {
      id: 'note-os-deadlocks',
      uploaderId: 'contrib-aarav',
      uploaderName: 'Aarav Mehta',
      title: 'CPU Scheduling, Semaphores & Deadlock Avoidance',
      description:
        'Comprehensive lecture synthesis covering preemptive scheduling algorithms, Peterson solution, counting semaphores, and Banker safety checks with solved numerical examples.',
      course: 'B.Tech Computer Science',
      subject: 'Operating Systems',
      semester: 'Semester 4',
      unit: 'Unit 2',
      status: 'APPROVED' as const,
      downloadCount: 142,
      createdAt: iso(60 * 24 * 6),
      sections: [
        {
          heading: '1. CPU Scheduling Metrics & Algorithms',
          points: [
            'Turnaround Time = Completion Time - Arrival Time; Waiting Time = Turnaround - Burst Time.',
            'Shortest Remaining Time First (SRTF) achieves provably minimal average waiting time among preemptive schedulers.',
            'Multilevel Feedback Queues balance interactive responsiveness with batch throughput using aging.',
          ],
        },
        {
          heading: '2. Process Synchronization & Critical Section',
          points: [
            'Any valid critical section protocol must satisfy Mutual Exclusion, Progress, and Bounded Waiting.',
            'Counting semaphores use atomic wait() and signal() primitives to coordinate producer-consumer bounded buffers.',
            'Monitor constructs encapsulate shared state and condition variables to eliminate manual lock ordering errors.',
          ],
        },
        {
          heading: '3. Deadlock Characterization & Banker Algorithm',
          points: [
            'Coffman conditions: Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait.',
            'Banker Safety Algorithm simulates allocation of Need[i] <= Work to verify a safe execution sequence.',
          ],
        },
      ],
    },
    {
      id: 'note-dsa-trees',
      uploaderId: 'contrib-diya',
      uploaderName: 'Diya Kulkarni',
      title: 'AVL Rotations, Red-Black Trees & B+ Tree Indexing',
      description:
        'Visual derivation of LL, RR, LR, RL rotations, amortized Red-Black tree recoloring rules, and disk-block B+ tree fanout calculations for database storage engines.',
      course: 'B.Tech Computer Science',
      subject: 'Data Structures & Algorithms',
      semester: 'Semester 3',
      unit: 'Unit 3',
      status: 'APPROVED' as const,
      downloadCount: 218,
      createdAt: iso(60 * 24 * 5),
      sections: [
        {
          heading: '1. AVL Height-Balanced Trees',
          points: [
            'Balance Factor BF(v) = height(left) - height(right), constrained strictly to {-1, 0, +1}.',
            'Single rotations (LL, RR) resolve outer-child imbalances; double rotations (LR, RL) resolve zig-zag insertions.',
            'Guarantees O(log n) worst-case lookup, insertion, and deletion.',
          ],
        },
        {
          heading: '2. Red-Black Invariants',
          points: [
            'Root and all NIL leaves are black; no red node may have a red child; every root-to-leaf path shares equal black-height.',
            'Insertion performs at most 2 rotations while recoloring propagates upward.',
          ],
        },
        {
          heading: '3. B+ Trees for Secondary Storage',
          points: [
            'Internal nodes store routing keys only, maximizing branching factor per 4 KB disk page.',
            'Leaf nodes hold data record pointers linked sequentially for efficient range scans.',
          ],
        },
      ],
    },
    {
      id: 'note-dbms-normalization',
      uploaderId: 'contrib-rohan',
      uploaderName: 'Rohan Nair',
      title: 'Functional Dependencies, BCNF & Serializability',
      description:
        'Exam-ready guide to Armstrong axioms, lossless-join decomposition, Boyce-Codd Normal Form vs 3NF tradeoffs, and conflict serializability precedence graphs.',
      course: 'B.Tech Computer Science',
      subject: 'Database Management Systems',
      semester: 'Semester 4',
      unit: 'Unit 4',
      status: 'APPROVED' as const,
      downloadCount: 184,
      createdAt: iso(60 * 24 * 4),
      sections: [
        {
          heading: '1. Normalization & Decomposition Properties',
          points: [
            'Lossless-Join test: (R1 intersect R2) must form a superkey of either R1 or R2.',
            '3NF preserves all functional dependencies; BCNF eliminates all redundancy from non-superkey determinants.',
          ],
        },
        {
          heading: '2. ACID Transactions & Concurrency Control',
          points: [
            'Conflict serializability checks if the precedence graph of conflicting R/W operations is acyclic.',
            'Strict Two-Phase Locking (Strict 2PL) holds exclusive locks until commit to prevent cascading aborts.',
          ],
        },
      ],
    },
    {
      id: 'note-cn-tcp',
      uploaderId: 'contrib-meera',
      uploaderName: 'Meera Iyer',
      title: 'TCP Congestion Control, Sliding Window & Subnetting',
      description:
        'CIDR VLSM subnetting worksheet paired with TCP AIMD congestion window traces (Slow Start, Congestion Avoidance, Fast Retransmit, Fast Recovery).',
      course: 'B.Tech Electronics & Comm.',
      subject: 'Computer Networks',
      semester: 'Semester 5',
      unit: 'Unit 3',
      status: 'APPROVED' as const,
      downloadCount: 129,
      createdAt: iso(60 * 24 * 3),
      sections: [
        {
          heading: '1. IPv4 CIDR & Longest Prefix Matching',
          points: [
            'A /26 subnet provides 64 addresses (62 usable host addresses after network and broadcast).',
            'Routers resolve forwarding tables using longest-prefix trie matching in hardware TCAM.',
          ],
        },
        {
          heading: '2. TCP Flow & Congestion Control',
          points: [
            'Slow Start doubles cwnd per RTT until reaching ssthresh, then transitions to linear AIMD growth.',
            'Three duplicate ACKs trigger Fast Retransmit without waiting for full RTO timeout expiration.',
          ],
        },
      ],
    },
    {
      id: 'note-math-eigen',
      uploaderId: 'contrib-kabir',
      uploaderName: 'Kabir Sen',
      title: 'Vector Spaces, Eigenvalues & Singular Value Decomposition',
      description:
        'Clean proofs and worked problems covering Rank-Nullity Theorem, Gram-Schmidt orthogonalization, spectral theorem for symmetric matrices, and SVD low-rank approximation.',
      course: 'B.Sc Mathematics',
      subject: 'Linear Algebra & Calculus',
      semester: 'Semester 2',
      unit: 'Unit 1',
      status: 'APPROVED' as const,
      downloadCount: 96,
      createdAt: iso(60 * 24 * 2),
      sections: [
        {
          heading: '1. Four Fundamental Subspaces & Rank-Nullity',
          points: [
            'For an m x n matrix A, rank(A) + nullity(A) = n.',
            'Left nullspace N(A^T) is orthogonal complement to the column space C(A).',
          ],
        },
        {
          heading: '2. Diagonalization & SVD',
          points: [
            'Real symmetric matrices always possess real eigenvalues and mutually orthogonal eigenvectors.',
            'SVD factors any matrix A = U * Sigma * V^T, enabling optimal Frobenius-norm rank-k compression.',
          ],
        },
      ],
    },
    {
      id: 'note-ml-gradient',
      uploaderId: 'contrib-ananya',
      uploaderName: 'Ananya Verma',
      title: 'Bias-Variance Tradeoff, Regularization & Backpropagation',
      description:
        'Complete derivation of L1/L2 regularized regression, logistic cross-entropy gradients, chain-rule backpropagation, and k-fold cross-validation.',
      course: 'MCA / Postgrad CS',
      subject: 'Machine Learning',
      semester: 'Semester 6',
      unit: 'Unit 2',
      status: 'APPROVED' as const,
      downloadCount: 163,
      createdAt: iso(60 * 18),
      sections: [
        {
          heading: '1. Generalization Error Decomposition',
          points: [
            'Expected MSE decomposes into Bias^2 + Variance + Irreducible Noise.',
            'Ridge (L2) shrinks correlated weights smoothly; Lasso (L1) induces sparse feature selection.',
          ],
        },
        {
          heading: '2. Gradient Descent & Backprop',
          points: [
            'Binary cross-entropy combined with sigmoid yields clean output error gradient (y_hat - y).',
            'Batch normalization stabilizes layer activation distributions during deep network optimization.',
          ],
        },
      ],
    },
    {
      id: 'note-pending-se',
      uploaderId: 'contrib-aarav',
      uploaderName: 'Aarav Mehta',
      title: 'SOLID Design Principles & Agile Sprint Estimation',
      description:
        'Draft summary of SOLID object-oriented design patterns, dependency inversion examples, and story-point velocity planning.',
      course: 'B.Tech Computer Science',
      subject: 'Software Engineering',
      semester: 'Semester 5',
      unit: 'Unit 1',
      status: 'PENDING' as const,
      downloadCount: 0,
      createdAt: iso(90),
      sections: [
        {
          heading: '1. SOLID Architecture Checklist',
          points: [
            'Single Responsibility: each module should encapsulate one cohesive reason to change.',
            'Dependency Inversion: high-level policy modules depend on abstractions rather than concrete adapters.',
          ],
        },
      ],
    },
  ];

  const notes: NoteRecord[] = sampleSpecs.map((spec) => {
    const fileName = `${spec.id}.pdf`;
    const filePath = path.join(UPLOAD_DIR, fileName);
    const pdfBuf = buildAcademicPdfBuffer({
      title: spec.title,
      course: spec.course,
      semester: spec.semester,
      subject: spec.subject,
      unit: spec.unit,
      contributor: spec.uploaderName,
      sections: spec.sections,
    });
    fs.writeFileSync(filePath, pdfBuf);

    return {
      id: spec.id,
      uploaderId: spec.uploaderId,
      uploaderName: spec.uploaderName,
      title: spec.title,
      description: spec.description,
      course: spec.course,
      subject: spec.subject,
      semester: spec.semester,
      unit: spec.unit,
      fileUrl: `/api/notes/${spec.id}/file`,
      storagePath: fileName,
      fileName: `${spec.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.pdf`,
      fileSizeBytes: pdfBuf.length,
      status: spec.status,
      createdAt: spec.createdAt,
      updatedAt: spec.createdAt,
      downloadCount: spec.downloadCount,
      rejectionReason: null,
      reviewedBy: spec.status === 'APPROVED' ? 'Academic Review Board' : null,
      reviewedAt: spec.status === 'APPROVED' ? spec.createdAt : null,
    };
  });

  return {
    adminClaimed: false,
    users: [],
    notes,
    bookmarks: [],
    reports: [],
    downloads: [],
    activityLogs: [
      {
        id: 'act-init-1',
        actorId: 'system',
        actorName: 'SemStack Archive',
        action: 'LIBRARY_INITIALIZED',
        targetType: 'NOTE',
        targetId: 'note-dsa-trees',
        summary: 'Initialized curated semester archive with 6 peer-reviewed PDF notes and 1 pending submission.',
        createdAt: iso(60 * 24),
      },
    ],
    passwordResets: [],
  };
}

class Store {
  private state: DatabaseState;

  constructor() {
    ensureDirs();
    if (fs.existsSync(DB_PATH)) {
      try {
        const raw = fs.readFileSync(DB_PATH, 'utf8');
        const parsed = JSON.parse(raw) as Partial<DatabaseState>;
        this.state = {
          adminClaimed: Boolean(parsed.adminClaimed),
          users: Array.isArray(parsed.users) ? parsed.users : [],
          notes: Array.isArray(parsed.notes) ? parsed.notes : [],
          bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          downloads: Array.isArray(parsed.downloads) ? parsed.downloads : [],
          activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
          passwordResets: Array.isArray(parsed.passwordResets) ? parsed.passwordResets : [],
        };
      } catch {
        this.state = seedInitialDatabase();
        this.persist();
      }
    } else {
      this.state = seedInitialDatabase();
      this.persist();
    }
  }

  private persist() {
    ensureDirs();
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  }

  getState(): DatabaseState {
    return this.state;
  }

  save() {
    this.persist();
  }

  logActivity(entry: Omit<ActivityLogRecord, 'id' | 'createdAt'>) {
    this.state.activityLogs.unshift({
      id: `act-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
      ...entry,
    });
    if (this.state.activityLogs.length > 200) {
      this.state.activityLogs = this.state.activityLogs.slice(0, 200);
    }
    this.persist();
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized);
  }

  findUserById(uid: string): StoredUser | undefined {
    return this.state.users.find((u) => u.uid === uid);
  }

  setUserRole(uid: string, role: UserRole): StoredUser | null {
    const user = this.findUserById(uid);
    if (!user) return null;
    user.role = role;
    this.persist();
    return user;
  }
}

export const store = new Store();
