/**
 * Pure TypeScript PDF 1.4 generator for valid, multi-section academic study PDFs.
 * Computes exact byte offsets for xref so every generated PDF opens cleanly in browsers.
 */

function escapePdfText(input: string): string {
  const ascii = input.replace(/[^\x20-\x7E]/g, ' ');
  return ascii
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars = 78): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface PdfNotePayload {
  title: string;
  course: string;
  semester: string;
  subject: string;
  unit: string;
  contributor: string;
  sections: Array<{ heading: string; points: string[] }>;
}

export function buildAcademicPdfBuffer(payload: PdfNotePayload): Buffer {
  const commands: string[] = [];

  // Header band
  commands.push('0.06 0.09 0.16 rg');
  commands.push('48 730 516 56 re f');

  // Brand tag inside header
  commands.push('BT');
  commands.push('/F2 10 Tf');
  commands.push('0.78 0.82 0.99 rg');
  commands.push(`64 764 Td (${escapePdfText('SEMSTACK ACADEMIC ARCHIVE')}) Tj`);
  commands.push('ET');

  commands.push('BT');
  commands.push('/F1 9 Tf');
  commands.push('0.90 0.92 0.96 rg');
  commands.push(
    `64 746 Td (${escapePdfText(`${payload.course} | ${payload.semester} | ${payload.unit}`)}) Tj`
  );
  commands.push('ET');

  // Main Title
  let y = 696;
  const titleLines = wrapLine(payload.title, 48);
  for (const line of titleLines) {
    commands.push('BT');
    commands.push('/F2 18 Tf');
    commands.push('0.06 0.09 0.16 rg');
    commands.push(`48 ${y} Td (${escapePdfText(line)}) Tj`);
    commands.push('ET');
    y -= 24;
  }

  // Subject & Contributor line
  commands.push('BT');
  commands.push('/F1 10 Tf');
  commands.push('0.35 0.40 0.48 rg');
  commands.push(
    `48 ${y} Td (${escapePdfText(`Subject: ${payload.subject}  |  Prepared by ${payload.contributor}`)}) Tj`
  );
  commands.push('ET');
  y -= 16;

  // Divider line
  commands.push('0.85 0.88 0.92 RG');
  commands.push('0.75 w');
  commands.push(`48 ${y} m 564 ${y} l S`);
  y -= 24;

  // Content sections
  for (const section of payload.sections) {
    if (y < 90) break;
    commands.push('BT');
    commands.push('/F2 12 Tf');
    commands.push('0.18 0.22 0.48 rg');
    commands.push(`48 ${y} Td (${escapePdfText(section.heading)}) Tj`);
    commands.push('ET');
    y -= 18;

    for (const point of section.points) {
      const wrapped = wrapLine(`- ${point}`, 82);
      for (let i = 0; i < wrapped.length; i++) {
        if (y < 76) break;
        const text = i === 0 ? wrapped[i] : `  ${wrapped[i]}`;
        commands.push('BT');
        commands.push('/F1 10 Tf');
        commands.push('0.15 0.19 0.25 rg');
        commands.push(`54 ${y} Td (${escapePdfText(text)}) Tj`);
        commands.push('ET');
        y -= 14;
      }
      y -= 4;
    }
    y -= 10;
  }

  // Footer
  commands.push('0.88 0.90 0.94 RG');
  commands.push('0.5 w');
  commands.push('48 56 m 564 56 l S');
  commands.push('BT');
  commands.push('/F1 8.5 Tf');
  commands.push('0.45 0.50 0.58 rg');
  commands.push('48 40 Td (SemStack - Your Semester. Your Notes. One Stack.) Tj');
  commands.push('ET');

  const streamContent = commands.join('\n');
  const streamLength = Buffer.byteLength(streamContent, 'utf8');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  const header = '%PDF-1.4\n';
  const offsets: number[] = [];
  let cursor = Buffer.byteLength(header, 'utf8');

  for (const obj of objects) {
    offsets.push(cursor);
    cursor += Buffer.byteLength(obj, 'utf8');
  }

  const xrefOffset = cursor;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    xref += `${String(off).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(header + objects.join('') + xref + trailer, 'utf8');
}
