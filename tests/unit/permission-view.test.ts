import { describe, expect, it } from 'vitest';
import { itemState, overallState } from '@/lib/client/permission-view';

const saved = { granted: ['teaching'], stale: [] as string[] };

describe('what a parent is shown for one permission', () => {
  it('is Granted only when the server says it is saved and nothing is being changed', () => {
    expect(itemState('teaching', { saved, draft: ['teaching'], saving: false, failed: false })).toBe('granted');
  });
  it('is Not granted when nothing is saved and nothing is ticked', () => {
    expect(itemState('tests', { saved, draft: ['teaching'], saving: false, failed: false })).toBe('not-granted');
  });
  it('is Pending, never Granted, for a tick that is not saved yet', () => {
    expect(itemState('tests', { saved, draft: ['teaching', 'tests'], saving: false, failed: false })).toBe('pending');
  });
  it('is Pending for a saved permission that has been unticked but not saved', () => {
    expect(itemState('teaching', { saved, draft: [], saving: false, failed: false })).toBe('pending');
  });
  it('is Pending while saving and while the saved state is still being read', () => {
    expect(itemState('tests', { saved, draft: ['tests'], saving: true, failed: false })).toBe('pending');
    expect(itemState('teaching', { saved: null, draft: [], saving: false, failed: false })).toBe('pending');
  });
  it('is Error when the saved state cannot be read', () => {
    expect(itemState('teaching', { saved: null, draft: [], saving: false, failed: true })).toBe('error');
  });
  it('keeps showing what is really saved after a save that failed', () => {
    expect(itemState('tests', { saved, draft: ['teaching', 'tests'], saving: false, failed: true })).toBe('error');
    expect(itemState('teaching', { saved, draft: ['teaching', 'tests'], saving: false, failed: true })).toBe('granted');
  });
});

describe('one word for a student', () => {
  it('sums up the saved permissions only', () => {
    expect(overallState(['teaching', 'tests'], { granted: ['teaching', 'tests'], stale: [] })).toBe('all');
    expect(overallState(['teaching', 'tests'], { granted: ['teaching'], stale: [] })).toBe('some');
    expect(overallState(['teaching'], { granted: [], stale: [] })).toBe('none');
    expect(overallState(['teaching'], { granted: [], stale: ['teaching'] })).toBe('renew');
    expect(overallState([], { granted: [], stale: [] })).toBe('not-needed');
  });
});
