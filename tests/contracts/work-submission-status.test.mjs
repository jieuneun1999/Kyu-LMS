import assert from 'node:assert/strict';
import test from 'node:test';
import { workSubmissionStatus } from '../../src/features/academic-items/provider-label.ts';

const observation = (state, extra = {}) => ({
  state,
  submissionId: null,
  confirmedAt: null,
  feedback: null,
  verifiedAt: '2026-11-24T00:00:00Z',
  ...extra,
});

test('My Work requires provider confirmation before showing a submission outcome', () => {
  const bridge = { source: 'simulated_lms' };
  const classroom = { source: 'google_classroom' };
  const verifiedAt = new Date('2026-11-24T00:00:00Z');
  const confirmed = { confirmedAt: verifiedAt.toISOString() };

  assert.deepEqual(workSubmissionStatus(bridge), { label: 'Status unverified', tone: 'muted' });
  assert.equal(workSubmissionStatus({ ...bridge, simulated: observation('assigned') }).label, 'Not submitted');
  assert.equal(workSubmissionStatus({ ...bridge, simulated: observation('assigned', { verifiedAt: null }) }).label, 'Status unverified');
  assert.equal(workSubmissionStatus({ ...bridge, simulated: observation('turned_in') }).label, 'Status unverified');
  assert.equal(workSubmissionStatus({ ...bridge, simulated: observation('turned_in', confirmed) }).label, 'Submitted to Simulated Microsoft Teams');
  assert.equal(workSubmissionStatus({ ...bridge, simulated: observation('returned', confirmed) }).label, 'Returned in Simulated Microsoft Teams');
  assert.equal(workSubmissionStatus({ ...bridge, stale: true, simulated: observation('turned_in', confirmed) }).label, 'Saved · may be stale');
  assert.equal(workSubmissionStatus({ ...classroom, officialStatus: 'not_submitted' }).label, 'Open in Classroom');
  assert.equal(workSubmissionStatus({ ...classroom, officialStatus: 'unknown', lastVerifiedAt: verifiedAt }).label, 'Open in Classroom');
  assert.equal(workSubmissionStatus({ ...classroom, officialStatus: 'submitted', stale: true, lastVerifiedAt: verifiedAt }).label, 'Saved · may be stale');
  assert.equal(workSubmissionStatus({ ...classroom, officialStatus: 'not_submitted', lastVerifiedAt: verifiedAt }).label, 'Not submitted');
  assert.equal(workSubmissionStatus({ ...classroom, officialStatus: 'submitted', lastVerifiedAt: verifiedAt }).label, 'Submitted');
  assert.equal(workSubmissionStatus({ ...classroom, officialStatus: 'returned', lastVerifiedAt: verifiedAt }).label, 'Returned');
  assert.equal(workSubmissionStatus({ source: 'personal', stale: true }).label, 'Personal');
});
