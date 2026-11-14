import test from 'node:test';
import assert from 'node:assert/strict';
import { pdf, docx, pptx } from '../../coursebridge/scripts/fixtures.mjs';
import { subjects } from '../../coursebridge/scripts/academic-catalogue.mjs';
import { chunkSections, extractDocument } from '../../src/server/ai/documents.ts';

test('seven synthetic course documents contain extractable text and honest citations', async () => {
  assert.deepEqual(subjects.map(item => item.code), ['DSA','OOP','NET','DM','IM','PM','TECH']);
  const formats = {
    pdf: [pdf, 'application/pdf'],
    docx: [docx, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    pptx: [pptx, 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  };
  for (const subject of subjects) {
    const [make, mime] = formats[subject.format];
    const sections = await extractDocument(make(subject.reference, subject.text), mime);
    const chunks = chunkSections(sections);
    assert.ok(chunks[0].text.includes(subject.reference));
    assert.ok(chunks[0].text.length > 100);
    if (subject.format === 'pdf') assert.deepEqual(chunks[0].location, { page: 1 });
    else if (subject.format === 'pptx') assert.deepEqual(chunks[0].location, { slide: 1 });
    else assert.equal(chunks[0].location.page, undefined);
  }
  await assert.rejects(extractDocument(new Uint8Array(), 'application/pdf'), /EMPTY/);
  await assert.rejects(extractDocument(new Uint8Array([1]), 'application/pdf'), /CORRUPT/);
  await assert.rejects(extractDocument(new Uint8Array([1]), 'image/png'), /UNSUPPORTED/);
});
