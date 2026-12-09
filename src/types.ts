export type UserRole = 'STUDENT' | 'REVIEWER' | 'ADMIN';

export type NoteStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface NoteRecord {
  id: string;
  uploaderId: string;
  uploaderName: string;
  title: string;
  description: string;
  course: string;
  subject: string;
  semester: string;
  unit: string;
  fileUrl: string;
  storagePath: string;
  fileName: string;
  fileSizeBytes: number;
  status: NoteStatus;
  createdAt: string;
  updatedAt: string;
  downloadCount: number;
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface BookmarkRecord {
  id: string;
  userId: string;
  noteId: string;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  userId: string;
  reporterName: string;
  noteId: string;
  noteTitle?: string;
  reason: string;
  status: ReportStatus;
  resolutionNote: string | null;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DownloadRecord {
  id: string;
  userId: string;
  noteId: string;
  downloadedAt: string;
  note?: NoteRecord | null;
}

export interface ActivityLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: 'NOTE' | 'USER' | 'REPORT' | 'AUTH';
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface PasswordResetRequestRecord {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  status: 'PENDING' | 'COMPLETED';
  createdAt: string;
}

export interface PlatformStats {
  approvedNotes: number;
  totalDownloads: number;
  contributors: number;
  activeSubjects: number;
}

export const COURSE_OPTIONS = [
  'B.Tech Computer Science',
  'B.Tech Electronics & Comm.',
  'B.Tech Mechanical Engg.',
  'B.Sc Mathematics',
  'BBA / Management',
  'MCA / Postgrad CS',
] as const;

export const SEMESTER_OPTIONS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
] as const;

export const UNIT_OPTIONS = [
  'Unit 1',
  'Unit 2',
  'Unit 3',
  'Unit 4',
  'Unit 5',
  'Complete Syllabus',
] as const;

export const SUBJECT_SUGGESTIONS = [
  'Data Structures & Algorithms',
  'Operating Systems',
  'Database Management Systems',
  'Computer Networks',
  'Discrete Mathematics',
  'Linear Algebra & Calculus',
  'Digital Logic Design',
  'Software Engineering',
  'Machine Learning',
  'Thermodynamics',
  'Financial Accounting',
] as const;
