/**
 * The made-up students behind the Nebula Network, Talent Hub and Investors demos. Everything here is invented
 * and is built in the visitor's browser. Nothing is read from or sent to the server, so a demo can never reach a
 * real child's profile.
 */
import type { CourseId } from './courses';
import { levelOf, nebulaScore, type Certificate, type Project } from './club';

export interface DemoStudent {
  username: string; avatar: string; about: string; skills: string[]; streak: number; lessons: number;
  certificates: { course: CourseId; title: string; right: number }[];
  projects: Project[];
  /** Short posts: [text, days ago]. */
  posts: [string, number][];
  /** A demo parent switched these on or off. A student whose parent hid them is shown to nobody. */
  listed: boolean; sponsorable: boolean; showPosts: boolean;
  /** Friends of the demo visitor in Nebula Network. */
  friend: boolean;
  /** Likes this student's posts and projects have had. */
  cheers: number;
  school?: [name: string, posts: [string, number][]];
}

const code = (lines: string[]) => lines.join('\n');

export const DEMO_STUDENTS: DemoStudent[] = [
  {
    username: 'demo_kavin', avatar: '🦊', about: 'Class 8', skills: ['Python', 'Maths', 'Robotics'], streak: 21, lessons: 120, listed: true, sponsorable: true, showPosts: true, friend: true, cheers: 14,
    certificates: [{ course: 'python', title: 'Python basics', right: 9 }, { course: 'web', title: 'Web pages', right: 8 }],
    projects: [
      { title: 'Marks calculator', about: 'Adds marks and shows the average and grade.', language: 'Python', code: code(['marks = [42, 45, 36]', 'average = sum(marks) / len(marks)', 'print("Average:", round(average, 1))']) },
      { title: 'Line-follower robot', about: 'A small robot that follows a black line using two light sensors.', language: 'Science model', code: '' },
    ],
    posts: [['Finished my first Python project today.', 3], ['Tip: check an equation by putting the answer back in.', 9]],
    school: ['Demo Public School', [['I explained fractions to my class at the maths club.', 6]]],
  },
  {
    username: 'demo_nila', avatar: '🐼', about: 'Class 8', skills: ['Web design', 'English', 'Drawing'], streak: 12, lessons: 80, listed: true, sponsorable: false, showPosts: false, friend: true, cheers: 9,
    certificates: [{ course: 'web', title: 'Web pages', right: 8 }],
    projects: [{ title: 'My class page', about: 'A web page with our class timetable and a photo-free banner.', language: 'HTML and CSS', code: '<h1>Class 8-A</h1>\n<p>Our timetable</p>' }],
    posts: [['Made a colour palette for my page.', 2]],
  },
  {
    username: 'demo_arjun', avatar: '🐯', about: 'Class 8', skills: ['Science', 'Tamil'], streak: 5, lessons: 30, listed: true, sponsorable: true, showPosts: false, friend: false, cheers: 2,
    certificates: [], projects: [], posts: [['I want to learn why the moon changes shape.', 4]],
  },
  {
    username: 'demo_fathima', avatar: '🦄', about: 'Class 9', skills: ['Maths', 'Chess', 'Public speaking'], streak: 30, lessons: 150, listed: true, sponsorable: true, showPosts: true, friend: true, cheers: 18,
    certificates: [{ course: 'python', title: 'Python basics', right: 10 }],
    projects: [{ title: 'Prime finder', about: 'Lists every prime number up to a number you type.', language: 'Python', code: code(['n = 30', 'for x in range(2, n + 1):', '    if all(x % d for d in range(2, x)):', '        print(x)']) }],
    posts: [['Won the school chess round today.', 1], ['Practised my speech for the assembly.', 7]],
    school: ['Demo Public School', [['Our class planted twelve saplings behind the library.', 5]]],
  },
  {
    username: 'demo_joseph', avatar: '🐙', about: 'Class 8', skills: ['Java', 'Robotics'], streak: 9, lessons: 60, listed: true, sponsorable: false, showPosts: false, friend: false, cheers: 6,
    certificates: [{ course: 'java', title: 'Java basics', right: 8 }],
    projects: [{ title: 'Number guessing game', about: 'The computer thinks of a number and you guess it.', language: 'Java', code: 'int secret = 7;\nSystem.out.println(secret == 7);' }],
    posts: [['Built my first Java loop.', 5]],
  },
  {
    username: 'demo_meera', avatar: '🦉', about: 'Class 8', skills: ['Music', 'English', 'Tamil'], streak: 15, lessons: 90, listed: true, sponsorable: true, showPosts: true, friend: true, cheers: 7,
    certificates: [], projects: [], posts: [['Wrote a short poem about rain in Tamil.', 2], ['Reading a new story book this week.', 8]],
  },
  {
    username: 'demo_ravi', avatar: '🐸', about: 'Class 9', skills: ['JavaScript', 'Web design'], streak: 18, lessons: 110, listed: true, sponsorable: true, showPosts: true, friend: true, cheers: 11,
    certificates: [{ course: 'javascript', title: 'JavaScript basics', right: 9 }],
    projects: [{ title: 'Tip calculator', about: 'Type a bill and see the tip and the total.', language: 'JavaScript', code: code(['const bill = 480;', 'const tip = bill * 0.1;', 'console.log(bill + tip);']) }],
    posts: [['My button finally changes colour when clicked.', 3]],
  },
  {
    username: 'demo_sana', avatar: '🐬', about: 'Class 9', skills: ['Science', 'Drawing', 'Sports'], streak: 7, lessons: 45, listed: false, sponsorable: false, showPosts: false, friend: false, cheers: 3,
    certificates: [], projects: [{ title: 'Water cycle model', about: 'A paper model with arrows for each step of the water cycle.', language: 'Science model', code: '' }], posts: [['Drew the parts of a flower.', 6]],
  },
  {
    username: 'demo_vimal', avatar: '🦁', about: 'Class 9', skills: ['Chess', 'Maths', 'C'], streak: 25, lessons: 130, listed: true, sponsorable: true, showPosts: false, friend: false, cheers: 8,
    certificates: [{ course: 'c', title: 'C basics', right: 8 }],
    projects: [{ title: 'Times table printer', about: 'Prints the times table of any number in C.', language: 'C', code: '#include <stdio.h>\nint main() { for (int i = 1; i <= 10; i++) printf("%d\\n", 7 * i); }' }],
    posts: [['Solved a hard chess puzzle.', 4]],
  },
  {
    username: 'demo_priya', avatar: '🦋', about: 'Class 10', skills: ['Python', 'Public speaking', 'Maths'], streak: 40, lessons: 200, listed: true, sponsorable: true, showPosts: true, friend: false, cheers: 22,
    certificates: [{ course: 'python', title: 'Python basics', right: 10 }, { course: 'web', title: 'Web pages', right: 9 }, { course: 'javascript', title: 'JavaScript basics', right: 8 }],
    projects: [
      { title: 'Quiz game', about: 'A five-question quiz that keeps your score.', language: 'Python', code: code(['score = 0', 'if input("2 + 2? ") == "4":', '    score += 1', 'print("Score:", score)']) },
      { title: 'Study timer', about: 'A page with a 25-minute study timer and a break reminder.', language: 'JavaScript', code: 'let minutes = 25;\nconsole.log(minutes + " minutes left");' },
    ],
    posts: [['Gave my first talk on how robots learn.', 2], ['Ten days of coding in a row.', 6]],
    school: ['Demo Public School', [['I led the science exhibition tour for parents.', 4]]],
  },
  {
    username: 'demo_hari', avatar: '🐵', about: 'Class 7', skills: ['Maths'], streak: 3, lessons: 12, listed: false, sponsorable: false, showPosts: false, friend: false, cheers: 0,
    certificates: [], projects: [], posts: [],
  },
];

/** The person who is looking around the Network demo. */
export const DEMO_ME: DemoStudent = {
  username: 'demo_asha', avatar: '🚀', about: 'Class 7', skills: ['Maths', 'Python', 'Drawing'], streak: 12, lessons: 48, listed: false, sponsorable: false, showPosts: false, friend: false, cheers: 5,
  certificates: [{ course: 'python', title: 'Python basics', right: 9 }],
  projects: [{ title: 'Marks calculator', about: 'Adds marks and shows the average.', language: 'Python', code: 'marks = [42, 45, 36]\nprint(sum(marks) / len(marks))' }],
  posts: [['Hello everyone, this is my first post here.', 5]],
};

export const daysAgo = (n: number, now = new Date()) => new Date(now.getTime() - n * 86_400_000 - 3_600_000).toISOString();

export const certificateOf = (student: DemoStudent, i: number, now = new Date()): Certificate => {
  const c = student.certificates[i];
  return { id: `DEMO-${student.username}-${i + 1}`, course: c.course, title: c.title, right: c.right, total: 10, at: daysAgo(10 + i * 7, now) };
};

export const scoreOf = (s: DemoStudent) => nebulaScore({ streak: s.streak, lessons: s.lessons, certificates: s.certificates.length, projects: s.projects.length, cheers: s.cheers });
export const levelNameOf = (s: DemoStudent) => levelOf(scoreOf(s)).name;
