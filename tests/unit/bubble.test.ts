/** Smart Bubble robot: the key is shown once, signs in as one student, and can do very little. Hardware NOT VERIFIED. */
import { describe, expect, it } from 'vitest';
import { Institutions, type DocStore, type Institution } from '@/lib/server/institution';
import { act } from '@/lib/server/institution-actions';
import { DEMO_CODE, demoSchool, runDemo } from '@/lib/server/institution-demo';

describe('Smart Bubble linking', () => {
  it('only the admin or Head Master links a robot; the key is returned once and never shown again', async () => {
    const student = (await runDemo('student', '2026-12-16', [])).view.me;
    const made = await runDemo('hm', '2026-12-16', [], { action: 'add-bubble', name: 'Desk robot', studentId: student.id });
    const result = made.result as { id: string; key: string };
    expect(result.key.split('.')).toHaveLength(3);
    expect(made.view.bubbles).toHaveLength(1);
    expect(JSON.stringify(made.view)).not.toContain(result.key.split('.')[2]);
    for (const role of ['teacher', 'student', 'parent'] as const) {
      const denied = await runDemo(role, '2026-12-16', [], { action: 'add-bubble', name: 'x', studentId: student.id });
      expect(denied.problem).not.toBe('');
    }
    const logged = (await runDemo('hm', '2026-12-16', [{ as: 'hm', body: { action: 'add-bubble', name: 'Desk robot', studentId: student.id } }], { action: 'log-view', target: 'audit' })).view;
    expect(logged.audit!.some((a) => /Smart Bubble/.test(a.action))).toBe(true);
  });

  it('refuses a student id that is not in the institution and removing an unknown robot', async () => {
    expect((await runDemo('hm', '2026-12-16', [], { action: 'add-bubble', name: 'R', studentId: 'NOPE' })).problem).not.toBe('');
    expect((await runDemo('hm', '2026-12-16', [], { action: 'remove-bubble', id: 'BXXXX' })).problem).not.toBe('');
  });
});

describe('Smart Bubble key', () => {
  const setup = async () => {
    let doc: Institution | null = demoSchool('2026-12-16');
    const store: DocStore<Institution> = { transact: async (_k, work) => work(doc, (n) => { doc = n; }), keys: async () => [DEMO_CODE] };
    const site = new Institutions(store, 'test-secret');
    const hm = { code: DEMO_CODE, parent: false, person: { id: 'HM', role: 'hm' as const, name: 'HM' } };
    const student = doc!.people.find((p) => p.role === 'student')!;
    const made = (await act(site, hm, { action: 'add-bubble', name: 'Desk', studentId: student.id })) as { key: string };
    return { site, made, student, hm };
  };

  it('signs in as exactly the linked student, never as staff or a parent', async () => {
    const { site, made, student } = await setup();
    const me = await site.bubble(made.key);
    expect(me).toMatchObject({ code: DEMO_CODE, parent: false, person: { id: student.id, role: 'student' } });
    const view = await site.view(me);
    expect(view.me.id).toBe(student.id);
    expect(view.audit).toBeUndefined();
    expect(view.bubbles).toBeUndefined();
  });

  it('rejects a wrong or malformed key, and a removed robot stops working', async () => {
    const { site, made, hm } = await setup();
    const [code, id] = made.key.split('.');
    for (const bad of [undefined, '', 'x', `${code}.${id}.wrong`, `${code}.BNONE.${made.key.split('.')[2]}`]) await expect(site.bubble(bad)).rejects.toThrow();
    await act(site, hm, { action: 'remove-bubble', id });
    await expect(site.bubble(made.key)).rejects.toThrow('not right');
  });
});
