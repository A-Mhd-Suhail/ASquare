/** Who lives in the made-up demo school. Shared by the demo school itself and by the screens that let a visitor pick a person. */
import type { DemoRole } from './institution';

export interface DemoPerson { id: string; role: DemoRole; name: string; detail: string; user: string }

const STUDENTS = [['Kavin', '8-A'], ['Nila', '8-A'], ['Arjun', '8-A'], ['Fathima', '8-A'], ['Joseph', '8-A'], ['Meera', '8-A'], ['Ravi', '9-B'], ['Sana', '9-B'], ['Vimal', '9-B'], ['Priya', '10-C'], ['Hari', '10-C'], ['Karthik', '10-C']] as const;
const TEACHERS = [['T-001', 'Arun', 'Mathematics', '8-A'], ['T-002', 'Priya', 'Science', '9-B'], ['T-003', 'Meena', 'English', '10-C'], ['T-004', 'Suresh', 'Social science', '']] as const;
/** Parents are named after the child they look after; their person id is the child's. */
const PARENTS = ['S-0001', 'S-0002', 'S-0010'] as const;

export const studentId = (i: number) => `S-${String(i + 1).padStart(4, '0')}`;
export const DEMO_STUDENT_LIST = STUDENTS.map(([name, className], i) => ({ id: studentId(i), name: `Demo ${name}`, className }));
export const DEMO_TEACHER_LIST = TEACHERS.map(([id, name, subject, className]) => ({ id, name: `Demo Teacher ${name}`, subject, className }));

export const DEMO_PEOPLE: DemoPerson[] = [
  { id: 'ADMIN', role: 'admin', name: 'Demo Admin', detail: 'Institution admin', user: 'demo.admin' },
  { id: 'HM-01', role: 'hm', name: 'Demo HM Lakshmi', detail: 'Head Master', user: 'demo.hm' },
  ...DEMO_TEACHER_LIST.map((t) => ({ id: t.id, role: 'teacher' as const, name: t.name, detail: `Teacher, ${t.subject}`, user: `demo.${t.name.split(' ').pop()!.toLowerCase()}` })),
  ...DEMO_STUDENT_LIST.map((s) => ({ id: s.id, role: 'student' as const, name: s.name, detail: `Class ${s.className} student`, user: `demo.${s.name.split(' ')[1].toLowerCase()}` })),
  ...PARENTS.map((id) => {
    const child = DEMO_STUDENT_LIST.find((s) => s.id === id)!;
    return { id, role: 'parent' as const, name: `Parent of ${child.name}`, detail: `Parent of a Class ${child.className} student`, user: `demo.parent.${child.name.split(' ')[1].toLowerCase()}` };
  }),
];

export const DEMO_DEFAULT: Record<DemoRole, string> = { admin: 'ADMIN', hm: 'HM-01', teacher: 'T-001', student: 'S-0001', parent: 'S-0001' };
export const demoPersonOf = (role: DemoRole, id?: string | null) => DEMO_PEOPLE.find((p) => p.role === role && p.id === (id ?? DEMO_DEFAULT[role])) ?? DEMO_PEOPLE.find((p) => p.id === DEMO_DEFAULT[role] && p.role === role)!;
