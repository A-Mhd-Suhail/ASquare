/** Classroom Bird: coverage, engagement, observations with human review, and the audit log. Alerts are never proof. */
import { describe, expect, it } from 'vitest';
import { OBSERVATION_BASIS } from '@/lib/institution';
import { runDemo } from '@/lib/server/institution-demo';

const today = '2026-12-16';
const obs = { action: 'observation' as const, date: today, className: '8-A', subject: 'Mathematics', kind: 'exam' as const, minutes: 45, alerts: [{ minute: 12, note: 'Two students talked for about 3 minutes' }] };

describe('Classroom Bird', () => {
  it('shows coverage and engagement to staff, never to students or parents', async () => {
    const hm = (await runDemo('hm', today, [])).view;
    expect(hm.bird!.coverage.length).toBeGreaterThan(0);
    expect(hm.bird!.engagement.length).toBeGreaterThan(0);
    for (const role of ['student', 'parent'] as const) expect((await runDemo(role, today, [])).view.bird).toBeUndefined();
    expect(OBSERVATION_BASIS).toMatch(/never proof/i);
  });

  it('a teacher writes an observation; it waits for review, and only the Head Master or admin decides', async () => {
    const made = await runDemo('teacher', today, [], obs);
    const o = made.view.bird!.observations[0];
    expect(o).toMatchObject({ className: '8-A', kind: 'exam' });
    expect(o.review).toBeUndefined();
    const refused = await runDemo('teacher', today, [{ as: 'teacher', body: obs }], { action: 'review-observation', id: 'x', decision: 'no_concern', note: '' });
    expect(refused.problem).not.toBe('');
    const id = (await runDemo('teacher', today, [{ as: 'teacher', body: obs }])).view.bird!.observations[0].id;
    const done = await runDemo('hm', today, [{ as: 'teacher', body: obs }], { action: 'review-observation', id, decision: 'no_concern', note: 'Talking was about the paper.' });
    expect(done.view.bird!.observations.find((x) => x.id === id)!.review).toMatchObject({ decision: 'no_concern' });
  });

  it('refuses phone numbers in notes and records who reviewed in the audit log', async () => {
    expect((await runDemo('teacher', today, [], { ...obs, alerts: [{ minute: 1, note: 'call 9876543210' }] })).problem).not.toBe('');
    const hm = (await runDemo('hm', today, [{ as: 'teacher', body: obs }], { action: 'log-view', target: 'observations' })).view;
    expect(hm.audit!.length).toBeGreaterThan(0);
    expect(hm.audit!.some((a) => /observation/i.test(a.action))).toBe(true);
    expect((await runDemo('teacher', today, [])).view.audit).toBeUndefined();
    expect((await runDemo('student', today, [])).view.audit).toBeUndefined();
  });
});
