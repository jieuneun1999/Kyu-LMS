import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAttachmentSize,
  isImageAttachment,
  parseSavedTask,
  PERSONAL_ATTACHMENT_MAX_BYTES,
} from '../../src/features/personal-tasks/contract.ts';
import {
  AttachmentFileError,
  validatePersonalAttachmentFile,
} from '../../src/server/personal-tasks/attachment-file.ts';

test('personal task attachments accept valid PNG, PDF, and UTF-8 text files', () => {
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const validatedPng = validatePersonalAttachmentFile('diagram.png', 'image/png', pngBytes);
  assert.equal(validatedPng.mimeType, 'image/png');
  assert.equal(validatedPng.sizeBytes, pngBytes.length);
  assert.equal(isImageAttachment(validatedPng.mimeType), true);

  const pdfBytes = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'latin1');
  const validatedPdf = validatePersonalAttachmentFile('handout.pdf', 'application/pdf', pdfBytes);
  assert.equal(validatedPdf.mimeType, 'application/pdf');
  assert.equal(isImageAttachment(validatedPdf.mimeType), false);

  const txtBytes = Buffer.from('VLAN trunking checklist line 1\nline 2', 'utf8');
  const validatedTxt = validatePersonalAttachmentFile('notes.txt', 'text/plain', txtBytes);
  assert.equal(validatedTxt.mimeType, 'text/plain');
  assert.equal(formatAttachmentSize(1536), '2 KB');
});

test('personal task attachments reject SVG, executable scripts, spoofed headers, and oversized files', () => {
  assert.throws(
    () => validatePersonalAttachmentFile('xss.svg', 'image/svg+xml', Buffer.from('<svg></svg>')),
    AttachmentFileError
  );
  assert.throws(
    () => validatePersonalAttachmentFile('fake.png', 'image/png', Buffer.from('not really a png')),
    AttachmentFileError
  );
  assert.throws(
    () => validatePersonalAttachmentFile('bad/path.txt', 'text/plain', Buffer.from('hi')),
    AttachmentFileError
  );
  assert.throws(
    () =>
      validatePersonalAttachmentFile(
        'oversized.txt',
        'text/plain',
        Buffer.alloc(PERSONAL_ATTACHMENT_MAX_BYTES + 1, 0x61)
      ),
    (err) => err instanceof AttachmentFileError && err.status === 413
  );
});

test('parseSavedTask preserves attachment metadata cleanly and defaults missing arrays to []', () => {
  const base = {
    id: '44444444-4444-4444-8444-444444444401',
    title: 'Lab notes',
    description: 'Check subnetting',
    due_at: null,
    created_at: '2026-11-28T00:00:00.000Z',
    updated_at: '2026-11-28T00:00:00.000Z',
    progress: 'todo',
    priority: 'normal',
    completed_at: null,
    version: 1,
    course_id: null,
    course_name: null,
    course_code: null,
  };
  assert.deepEqual(parseSavedTask(base).attachments, []);

  const withAttachment = parseSavedTask({
    ...base,
    attachments: [
      {
        id: '77777777-7777-4777-8777-777777777701',
        item_id: base.id,
        file_name: 'diagram.png',
        mime_type: 'image/png',
        size_bytes: 512,
        created_at: '2026-11-28T00:01:00.000Z',
      },
    ],
  });
  assert.equal(withAttachment.attachments.length, 1);
  assert.equal(withAttachment.attachments[0].file_name, 'diagram.png');
});
