/**
 * The portal home page and Nebula for Institutions, end to end: an institution registers, the site owner
 * verifies it, it gives IDs, builds a timetable, and the teacher, student and parent each see their part.
 * No AI is reached: this server has no local model, so notes are made from the board lines.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

const tag = Date.now().toString(36).slice(-6).toUpperCase();
const fits = () => document.documentElement.scrollWidth <= window.innerWidth;
const axe = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const fresh = async (browser: Browser, baseURL?: string) => (await browser.newContext({ baseURL })).newPage();

for (const [size, viewport] of [['phone', { width: 360, height: 740 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`home: four small portal cards, with Parent and Admin at the very bottom (${size})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    // The hero fades in; colours are measured once it has settled.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const portals = page.getByRole('region', { name: 'Choose your portal' });
    await expect(portals.getByRole('heading', { level: 3 })).toHaveText(['My Study Room', 'Institution', 'Recruiters', 'Investors']);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText(['Home', 'About', 'Privacy']);
    const language = page.getByRole('banner').getByRole('combobox', { name: 'Select language' });
    await expect(language.locator('option')).toHaveText(['Select language', 'English', 'தமிழ் (Soon)', 'తెలుగు (Soon)', 'हिन्दी (Soon)']);
    // Nothing in the top bars is cut off, also on the narrowest phone.
    for (const item of await page.getByRole('banner').locator('a, select').all()) await expect(item).toBeInViewport({ ratio: 1 });
    // Learning cards, then portals, then subjects, then the lesson board.
    const order = [page.getByRole('region', { name: 'Ways to learn' }), portals, page.getByRole('region', { name: 'Browse by Subject' }), page.getByRole('heading', { level: 1 })];
    const tops = await Promise.all(order.map(async (part) => (await part.boundingBox())!.y));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    const ledge = page.getByRole('contentinfo').getByRole('navigation', { name: 'Parents and admin' });
    await expect(ledge.getByRole('link')).toHaveCount(2);
    if (size === 'desktop') {
      const [parent, admin] = await Promise.all([ledge.getByRole('link', { name: /Parent portal/ }).boundingBox(), ledge.getByRole('link', { name: /Admin/ }).boundingBox()]);
      expect(Math.abs(parent!.y - admin!.y)).toBeLessThan(2);
    }
    expect(await page.evaluate(fits)).toBe(true);
    expect(await axe(page)).toEqual([]);
    await portals.screenshot({ path: `test-results/sweep/${size}-home-portals.png` });
    await portals.getByRole('link', { name: 'Investors' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Nebula Investors' })).toBeVisible();
  });
}

test('an institution is verified, gives IDs, and its HM, teacher, student and parent each see their part', async ({ page, browser, baseURL }) => {
  test.setTimeout(240_000);
  const day = new Date().getDay();
  const schoolDay = day === 0 ? 1 : day;

  // Register.
  await page.goto('/');
  await page.getByRole('region', { name: 'Choose your portal' }).getByRole('link', { name: 'Institution' }).click();
  await page.getByRole('link', { name: 'Register your institution' }).click();
  await page.getByLabel('Institution name').fill(`Green Valley ${tag}`);
  await page.getByLabel('City or town').fill('Madurai');
  await page.getByLabel(/Board or university/).fill('CBSE');
  await page.getByLabel(/Registration, affiliation/).fill(`UDISE${tag}`);
  await page.getByLabel(/Your name/).fill('R Kumar');
  await page.getByLabel('Office phone').fill('0452 123 4567');
  await page.getByLabel('Official email').fill(`office_${tag}@gv.example`);
  await page.getByLabel(/Admin password/).fill('admin-pass-1');
  await page.getByLabel('Registration or affiliation certificate').check();
  await page.getByLabel('ID proof of the principal or owner').check();
  await page.getByLabel(/I am allowed to register/).check();
  await page.getByRole('button', { name: 'Send for verification' }).click();
  const code = (await page.getByTestId('registered').locator('.inst-id').textContent())!.trim();
  expect(code).toMatch(/^INS-[A-Z0-9]{6}$/);
  await page.screenshot({ path: 'test-results/sweep/institution-registered.png', fullPage: true });

  const logIn = async (p: Page, id: string, password: string, parent = false) => {
    const role = parent ? 'parent' : id === 'ADMIN' ? 'admin' : id.startsWith('HM') ? 'hm' : id.startsWith('T') ? 'teacher' : 'student';
    await p.goto(`/institution?as=${role}`);
    await p.getByLabel('Institution ID').fill(code);
    if (id !== 'ADMIN') await p.getByLabel(parent ? 'Your child’s student ID' : 'Your ID').fill(id);
    await p.getByLabel(parent ? 'Your child’s password' : 'Password', { exact: true }).fill(password);
    await p.getByRole('button', { name: parent ? 'Open my child’s school page' : 'Log in to my institution' }).click();
  };
  await logIn(page, 'ADMIN', 'admin-pass-1');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('still being verified');

  // The site owner checks and approves.
  const owner = await fresh(browser, baseURL);
  await owner.goto('/admin');
  await owner.getByLabel('Admin password').fill('12345');
  await owner.getByRole('button', { name: 'Log in' }).click();
  await owner.getByRole('tab', { name: 'Verify' }).click();
  const row = owner.getByTestId('admin-institution').filter({ hasText: code });
  await expect(row).toContainText(`UDISE${tag}`);
  await owner.getByLabel('Approval code').fill('e2e-recruiter-code');
  await row.getByRole('button', { name: /^Approve/ }).click();
  await expect(row.getByText('Approved')).toBeVisible();
  await owner.screenshot({ path: 'test-results/sweep/admin-verify.png', fullPage: true });

  // The institution admin gives IDs.
  await page.getByRole('button', { name: 'Log in to my institution' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'R Kumar' })).toBeVisible();
  await page.getByRole('tab', { name: 'Teacher and student IDs' }).click();
  const issue = async (role: string, name: string, cls = '', subjects = '') => {
    await page.getByLabel('Role').selectOption({ label: role });
    await page.getByLabel('Full name').fill(name);
    if (cls) await page.getByLabel(/Class/).first().fill(cls);
    if (subjects) await page.getByLabel(/Subjects/).fill(subjects);
    await page.getByRole('button', { name: 'Create ID' }).click();
    const slip = page.getByTestId('issued');
    await expect(slip).toContainText(name);
    const id = (await slip.getByTestId('issued-id').textContent())!;
    const password = (await slip.getByTestId('issued-password').textContent())!;
    await slip.getByRole('button', { name: 'Done' }).click();
    return { id, password };
  };
  const hm = await issue('Head Master', 'Lakshmi');
  const teacher = await issue('Teacher', 'Meena', '', 'Maths');
  const student = await issue('Student', 'Kavi', '8-A');
  await issue('Student', 'Anu', '8-A');
  expect([hm.id, teacher.id, student.id]).toEqual(['HM-01', 'T-001', 'S-0001']);

  // The Head Master builds the timetable and syllabus, sees totals, and switches on the classroom camera.
  const head = await fresh(browser, baseURL);
  await logIn(head, hm.id, hm.password);
  await expect(head.getByTestId('stat-Teachers')).toContainText('1');
  await expect(head.getByTestId('stat-Students')).toContainText('2');
  // The Head Master has no S-Book (Smart Book) section.
  await expect(head.getByRole('tab', { name: /S-Book|G-Book/ })).toHaveCount(0);
  await head.getByRole('tab', { name: 'Build timetable' }).click();
  const period = head.locator('form', { has: head.getByRole('heading', { name: 'Add a period' }) });
  await period.getByLabel('Day').selectOption(String(schoolDay));
  await period.getByLabel('Starts').fill('09:00');
  await period.getByLabel('Ends').fill('09:45');
  await period.getByLabel('Class').fill('8-A');
  await period.getByLabel('Subject').fill('Maths');
  await period.getByLabel('Teacher').selectOption({ label: 'Meena (T-001)' });
  await period.getByRole('button', { name: 'Add period' }).click();
  await expect(head.getByTestId('period')).toContainText('8-A Maths');
  const syllabus = head.locator('form', { has: head.getByRole('heading', { name: /Syllabus/ }) });
  await syllabus.getByLabel('Class').fill('8-A');
  await syllabus.getByLabel('Subject').fill('Maths');
  await syllabus.getByLabel(/Topics, one on each line/).fill('Fractions\nDecimals\nRatios');
  await syllabus.getByRole('button', { name: 'Save syllabus' }).click();
  await expect(syllabus).toContainText('3 topics');
  await head.getByRole('tab', { name: 'Camera settings' }).click();
  await expect(head.getByTestId('monitor-notice')).toContainText('No video is saved or sent');
  await head.getByLabel(/We have read this/).check();
  await head.getByRole('button', { name: 'Switch on the classroom camera' }).click();
  await expect(head.getByTestId('monitor-state')).toContainText('On since');
  expect(await head.evaluate(fits)).toBe(true);
  await head.screenshot({ path: 'test-results/sweep/hm-monitor.png', fullPage: true });

  // The teacher: today's class, attendance, notes and the classroom report.
  const teach = await fresh(browser, baseURL);
  await logIn(teach, teacher.id, teacher.password);
  if (day !== 0) await expect(teach.getByTestId('today-class')).toContainText('8-A');
  // Teachers have no register or notes tabs; the Head Master keeps those but has no S-Book.
  for (const name of ['Attendance', 'Notes']) await expect(teach.getByRole('tab', { name })).toHaveCount(0);
  await head.getByRole('tab', { name: 'Attendance' }).click();
  await head.getByRole('checkbox', { name: /Kavi/ }).check();
  await head.getByRole('button', { name: 'Save attendance' }).click();
  await expect(head.getByRole('status')).toContainText('1 present, 1 absent');
  await head.getByRole('tab', { name: 'Notes' }).click();
  await head.getByLabel('Subject').fill('Maths');
  await head.getByLabel('Title').fill('Fractions');
  await head.getByLabel('Notes for students').fill('A fraction is a part of a whole. 1/2 means one of two equal parts.');
  await head.getByRole('button', { name: 'Save notes' }).click();
  await expect(head.getByTestId('note')).toContainText('one of two equal parts');
  if (day !== 0) {
    await teach.getByRole('tab', { name: 'Classroom camera' }).click();
    await teach.getByLabel('Today’s class').selectOption({ index: 1 });
    await expect(teach.getByTestId('consent-count')).toContainText('0 of 2');
    await teach.getByLabel('What was written on the board').fill('Fractions\nA fraction is a part of a whole\n1/2 = 2/4');
    await teach.getByRole('button', { name: 'End class and send report' }).click();
    await expect(teach.getByTestId('class-report')).toContainText('Fractions');
    await expect(teach.getByTestId('topic-match')).toHaveText('100%');
    await teach.screenshot({ path: 'test-results/sweep/teacher-report.png', fullPage: true });
  }

  // The student: calendar, notes, attendance, a doubt to the teacher and the assistant.
  const learner = await fresh(browser, baseURL);
  await learner.setViewportSize({ width: 390, height: 844 });
  await logIn(learner, student.id, student.password);
  // One login, two places: right after it the student chooses School or My Study Room.
  await expect(learner.getByTestId('chooser')).toBeVisible();
  await learner.getByTestId('choose-study').click();
  await expect(learner).toHaveURL(/\/dashboard/);
  await expect(learner.getByText('Kavi').first()).toBeVisible();
  // The class in the Study Room is the class the school set, and the top bar leads back to School without a login.
  await learner.goto('/settings');
  await expect(learner.getByTestId('official-class')).toContainText('Class 8');
  await expect(learner.getByTestId('official-class')).toContainText('Only your school administrator');
  await learner.getByTestId('switch-school').click();
  await expect(learner).toHaveURL(/open=school/);
  await expect(learner.getByRole('heading', { level: 1, name: 'Kavi' })).toBeVisible();
  if (day !== 0) await expect(learner.getByTestId('today-class')).toContainText('Fractions');
  await learner.getByRole('tab', { name: 'Calendar' }).click();
  await expect(learner.getByRole('heading', { name: /\d{4}$/ }).first()).toBeVisible();
  if (day !== 0) await expect(learner.getByTestId('day-class')).toContainText('topic 1 of 3');
  await learner.screenshot({ path: 'test-results/sweep/student-calendar.png', fullPage: true });
  await learner.getByRole('tab', { name: 'Notes' }).click();
  await expect(learner.getByTestId('note').first()).toBeVisible();
  if (day !== 0) await expect(learner.getByTestId('note').filter({ hasText: 'Copied from the class board' })).toContainText('1/2 = 2/4');
  // Attendance and marks are for adults; the student has no tab for them.
  for (const name of ['Attendance']) await expect(learner.getByRole('tab', { name })).toHaveCount(0);
  await learner.getByRole('tab', { name: 'Doubt Media' }).click();
  await learner.getByLabel('Who should see it').selectOption({ index: 1 });
  await learner.getByLabel('Your doubt').fill('Why is 2/4 the same as 1/2?');
  await learner.getByRole('button', { name: 'Send' }).click();
  await expect(learner.getByTestId('doubt')).toContainText('Waiting for an answer');
  await learner.getByRole('tab', { name: 'My assistant' }).click();
  await learner.getByLabel('Ask your assistant').fill('What are my classes today?');
  await learner.getByRole('button', { name: 'Ask' }).click();
  await expect(learner.getByTestId('assistant-answer')).toContainText(day === 0 ? 'no classes' : 'Maths');
  expect(await learner.evaluate(fits)).toBe(true);
  expect(await axe(learner)).toEqual([]);
  await expect(learner.getByRole('link', { name: /Campus/ })).toHaveCount(0);

  // The teacher answers; the Head Master sees the report under the teacher's name.
  await teach.getByRole('tab', { name: 'Doubt Media' }).click();
  await teach.getByLabel('Answer to Kavi').fill('Both are half of the whole.');
  await teach.getByRole('button', { name: 'Answer' }).click();
  await expect(teach.getByTestId('doubt')).toContainText('Both are half');
  if (day !== 0) {
    await head.getByRole('tab', { name: 'Classroom reports' }).click();
    await expect(head.getByRole('region', { name: 'Reports for Meena' })).toContainText('average match 100%');
  }

  // Homework reaches the student, the answer reaches the teacher, and both pages move.
  await teach.getByRole('tab', { name: 'Homework' }).click();
  await teach.getByLabel('Class').selectOption('8-A');
  await teach.getByLabel('Subject').fill('Maths');
  await teach.getByLabel('What to do').fill('Shade one half of a circle.');
  await teach.getByRole('button', { name: 'Post homework' }).click();
  await expect(teach.getByTestId('homework')).toContainText('0 of 2 submitted');
  await learner.reload();
  await expect(learner.getByTestId('homework-due')).toContainText('1 homework task');
  await learner.getByRole('tab', { name: 'Homework' }).click();
  await learner.getByLabel('Your answer').fill('I shaded the left half.');
  await learner.getByRole('button', { name: 'Submit' }).click();
  await expect(learner.getByTestId('homework')).toContainText('Submitted');
  await teach.reload();
  await teach.getByRole('tab', { name: 'Homework' }).click();
  await teach.getByText('Read the answers').click();
  await expect(teach.getByTestId('submission')).toContainText('I shaded the left half.');

  // A project is liked, commented on and its owner followed; the points follow.
  await learner.getByRole('tab', { name: 'School Media' }).click();
  await learner.getByLabel('About').selectOption('project');
  await learner.getByLabel('Your post').fill('A fraction wall made from card.');
  await learner.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(learner.getByTestId('post')).toContainText('fraction wall');
  await teach.getByRole('tab', { name: 'School Media' }).click();
  const wall = teach.getByTestId('post').filter({ hasText: 'fraction wall' });
  await wall.getByRole('button', { name: /^Like/ }).click();
  await expect(wall.getByRole('button', { name: /^Liked/ })).toBeVisible();
  await wall.getByLabel(/Comment on the post/).fill('Neat work, Kavi');
  await wall.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(wall.getByTestId('comment')).toContainText('Neat work');
  await wall.getByRole('button', { name: 'Kavi', exact: true }).click();
  const profile = teach.getByRole('region', { name: 'Profile of Kavi' });
  await profile.getByRole('button', { name: 'Follow' }).click();
  await expect(profile.getByTestId('followers')).toHaveText('1');
  await learner.reload();
  await learner.getByRole('tab', { name: 'My profile' }).click();
  await expect(learner.getByTestId('my-follows')).toContainText('1 followers');
  // Homework 8, a doubt 5, a post 2, one like 1 and one commenter 2; marked absent, so no attendance points.
  await expect(learner.getByTestId('points')).toHaveText('18 points');
  // The teacher marks good class work, and the student has 2 more points.
  await teach.getByRole('tab', { name: 'Home', exact: true }).click();
  await teach.getByText('Who took part well today?').click();
  await teach.getByRole('checkbox', { name: 'Kavi' }).check();
  await teach.getByRole('button', { name: 'Save class work' }).click();
  await expect(teach.getByRole('status')).toContainText('Saved');
  await learner.reload();
  await learner.getByRole('tab', { name: 'My profile' }).click();
  await expect(learner.getByTestId('points')).toHaveText('20 points');

  // The parent decides about the camera.
  const parent = await fresh(browser, baseURL);
  await logIn(parent, student.id, student.password, true);
  await expect(parent.getByRole('heading', { level: 1, name: 'Kavi’s parent' })).toBeVisible();
  await parent.getByRole('tab', { name: 'Camera permission' }).click();
  await parent.getByLabel(/I am Kavi’s parent/).check();
  await parent.getByRole('button', { name: 'I agree' }).click();
  await expect(parent.getByTestId('parent-consent-state')).toContainText('You agreed');
  await parent.getByRole('tab', { name: 'S-Book' }).click();
  await expect(parent.getByTestId('sbook')).toContainText('Attendance 0%');
});

test('a sponsor applies with organisation details and waits for the site owner', async ({ page }) => {
  await page.goto('/sponsor');
  await page.getByRole('button', { name: 'Apply for access' }).click();
  await page.getByLabel('Company or organisation').fill(`Hope Trust ${tag}`);
  await page.getByLabel('Your name').fill('Arun');
  await page.getByLabel('Website').fill('hope.example');
  await page.getByLabel(/Company registration number/).fill('TRUST-2020-123');
  await page.getByLabel('City of your office').fill('Coimbatore');
  await page.getByLabel(/Why you want to invest/).fill('We pay school fees for children who love science.');
  await page.getByLabel('Work email').fill(`hope_${tag.toLowerCase()}@trust.example`);
  await page.getByLabel('Password').fill('long-enough');
  await page.getByRole('button', { name: 'Send application' }).click();
  await expect(page.getByTestId('talent-waiting')).toContainText('registration number');
});

test('distraction-free lessons list opens a lesson on the board', async ({ page }) => {
  await page.goto('/watch');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('without distractions');
  await expect(page.getByTestId('watch-topic').first()).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

test('every institution role opens in one click as a demo, without a password or a session', async ({ page, context }) => {
  await page.goto('/institution');
  // Each role is named on the login page, and registering is a separate link below.
  await expect(page.getByRole('main').getByRole('heading', { level: 3 })).toHaveText(['Student', 'Teacher', 'Parent', 'Head Master', 'Institution admin']);
  await expect(page.getByRole('link', { name: 'Register your institution' })).toBeVisible();
  await page.screenshot({ path: 'test-results/sweep/desktop-institution-roles.png', fullPage: true });
  const bar = page.getByTestId('demo-bar');
  const tab = (name: string) => page.getByRole('tab', { name });

  await page.getByRole('link', { name: 'Teacher demo' }).click();
  await expect(bar).toContainText('made-up school');
  await expect(page.getByTestId('today-class').first()).toContainText('Mathematics');
  await tab('Calendar and topics').click();
  await expect(page.getByTestId('day-class').first()).toContainText(/topic \d+ of/);
  await page.screenshot({ path: 'test-results/sweep/demo-teacher-calendar.png', fullPage: true });
  // A change made as the Head Master shows up for the student in the same demo.
  const roles = page.getByRole('navigation', { name: 'Demo roles' });
  await roles.getByRole('link', { name: 'Head Master' }).click();
  await tab('Notes').click();
  await page.locator('label', { hasText: /^Class/ }).locator('select').selectOption('8-A');
  await page.getByLabel('Subject').fill('Maths');
  await page.getByLabel('Title').fill('Demo note from the school');
  await page.getByLabel('Notes for students').fill('Practise two sums tonight.');
  await page.getByRole('button', { name: 'Save notes' }).click();
  await expect(page.getByTestId('note').filter({ hasText: 'Demo note from the school' })).toBeVisible();

  await roles.getByRole('link', { name: 'Student' }).click();
  await tab('Notes').click();
  await expect(page.getByTestId('note').filter({ hasText: 'Demo note from the school' })).toBeVisible();
  await expect(tab('My assistant')).toBeVisible();
  await expect(tab('Attendance')).toHaveCount(0);

  await roles.getByRole('link', { name: 'Head Master' }).click();
  await expect(page.getByTestId('stat-Teachers')).toContainText('4');
  await expect(page.getByTestId('stat-Students')).toContainText('12');
  await page.screenshot({ path: 'test-results/sweep/demo-hm.png', fullPage: true });
  await tab('Classroom reports').click();
  await expect(page.getByRole('region', { name: 'Reports for Demo Teacher Arun' })).toContainText('average match');

  await roles.getByRole('link', { name: 'Parent' }).click();
  await expect(page.getByRole('main')).toContainText('Average mark');
  await roles.getByRole('link', { name: 'Institution admin' }).click();
  await tab('Documents').click();
  await expect(page.getByRole('main')).toContainText('Verification: approved');

  // The demo gave no way into any real institution.
  expect(await context.cookies()).toEqual([]);
  expect((await context.request.get('/api/institution')).status()).toBe(401);
});

for (const [size, viewport] of [['phone', { width: 390, height: 844 }], ['mac', { width: 1440, height: 800 }]] as const) {
  test(`the other demos open in one click and fit the screen (${size})`, async ({ page, context }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const asked: string[] = [];
    page.on('request', (r) => { if (/\/api\/(scout|campus-admin)/.test(r.url())) asked.push(r.url()); });
    const look = async (name: string) => {
      await expect(page.getByTestId('demo-bar')).toContainText('Demo');
      expect(await page.evaluate(fits)).toBe(true);
      expect(await axe(page)).toEqual([]);
      await page.screenshot({ path: `test-results/sweep/${size}-${name}.png`, fullPage: true });
    };
    const open = async (name: RegExp) => { await page.goto('/demo'); await page.getByRole('link', { name }).click(); };

    await page.goto('/demo');
    await expect(page.getByRole('main').getByRole('link')).toHaveCount(27);
    await page.screenshot({ path: `test-results/sweep/${size}-demos.png`, fullPage: true });
    await open(/in My Study Room$/);
    await look('demo-study');
    await open(/in Recruiters$/);
    await expect(page.getByTestId('talent')).toHaveCount(9);
    await page.getByTestId('talent').first().getByText('Show interest').click();
    await page.getByRole('button', { name: 'Send to the parent' }).click();
    await expect(page.getByTestId('talent').first()).toContainText('Interest sent');
    await look('demo-recruiter');
    await open(/in Investors$/);
    await expect(page.getByTestId('talent')).toHaveCount(7);
    await look('demo-sponsor');
    await open(/in Site admin$/);
    await page.getByRole('button', { name: 'Approve Demo Matriculation School' }).click();
    await look('demo-admin');
    await open(/^Enter as Demo Teacher Arun,/);
    await look('demo-teacher');

    expect(asked).toEqual([]);
    expect(await context.cookies()).toEqual([]);
    // The login pages, for the eye.
    for (const [name, path] of [['login-roles', '/institution'], ['login-teacher', '/institution?as=teacher'], ['login-company', '/talent'], ['login-sponsor', '/sponsor'], ['home', '/']]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForTimeout(400);
      expect(await page.evaluate(fits)).toBe(true);
      await page.screenshot({ path: `test-results/sweep/${size}-${name}.png`, fullPage: true });
    }
  });
}

for (const [width, height] of [[1440, 900], [1000, 575]] as const) {
  test(`every portal link shows without scrolling at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const links = page.getByRole('region', { name: 'Choose your portal' }).getByRole('link');
    // One box for each portal, with nothing else to press inside it.
    await expect(links).toHaveText(['My Study Room', 'Institution', 'Recruiters', 'Investors']);
    for (const link of await links.all()) await expect(link).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `test-results/sweep/home-${width}x${height}.png` });
  });
}

test('the My Study Room box goes straight to the student’s page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('region', { name: 'Choose your portal' }).getByRole('link', { name: 'My Study Room' }).click();
  // A device with no learner yet is asked for a nickname and class first.
  await expect(page).toHaveURL(/\/(dashboard|onboarding)/);
});

test('a finished class holds its notes, doubts and posts are shared inside the school, and leagues move', async ({ page }) => {
  test.setTimeout(120_000);
  const tab = (name: string) => page.getByRole('tab', { name });
  const roles = page.getByRole('navigation', { name: 'Demo roles' });
  await page.goto('/institution?demo=student');

  // Calendar: an earlier school day, then the class, then its notes.
  await tab('Calendar and topics').click();
  const back = new Date();
  do { back.setDate(back.getDate() - 1); } while (back.getDay() === 0);
  if (back.getMonth() !== new Date().getMonth()) await page.getByRole('button', { name: 'Previous month' }).click();
  await page.getByRole('button', { name: new RegExp(`^\\w+day, ${back.getDate()} `) }).click();
  const done = page.getByTestId('day-class').first();
  await done.locator('summary').first().click();
  await expect(done.getByTestId('note')).toBeVisible();
  await page.screenshot({ path: 'test-results/sweep/demo-class-notes.png', fullPage: true });

  // The student posts a doubt for everyone and something learnt.
  await tab('Doubt Media').click();
  await page.getByLabel('Your doubt').fill('What is the difference between area and volume?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByTestId('doubt').filter({ hasText: 'area and volume' })).toContainText('Waiting for an answer');
  await tab('School Media').click();
  await page.getByLabel('Your post').fill('I learnt how to draw a bar chart today.');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByTestId('post').filter({ hasText: 'bar chart' })).toContainText('Demo Kavin');
  await page.screenshot({ path: 'test-results/sweep/demo-school-media.png', fullPage: true });
  await tab('My profile').click();
  await expect(page.getByTestId('league')).toHaveText(/Bronze|Silver|Gold/);
  expect(await axe(page)).toEqual([]);

  // The teacher solves it and earns points.
  await roles.getByRole('link', { name: 'Teacher' }).click();
  await tab('My profile').click();
  const before = Number((await page.getByTestId('points').textContent())!.split(' ')[0]);
  await tab('Doubt Media').click();
  const doubt = page.getByTestId('doubt').filter({ hasText: 'area and volume' });
  await doubt.getByRole('textbox').fill('Area covers a flat shape; volume fills a solid.');
  await doubt.getByRole('button', { name: 'Answer' }).click();
  await expect(doubt).toContainText('Demo Teacher Arun: Area covers');
  await tab('My profile').click();
  await expect(page.getByTestId('points')).toHaveText(`${before + 10} points`);
  await page.screenshot({ path: 'test-results/sweep/demo-profile.png', fullPage: true });
  expect(await axe(page)).toEqual([]);
});

test('every portal opens on the profile with the day’s classes below it', async ({ page }) => {
  for (const [role, name] of [['student', 'Demo Kavin'], ['teacher', 'Demo Teacher Arun'], ['hm', 'Demo HM Lakshmi'], ['parent', 'Demo Kavin’s parent'], ['admin', 'Demo Admin']] as const) {
    await page.goto(`/institution?demo=${role}`);
    await expect(page.getByRole('tab', { name: 'Home', exact: true })).toHaveAttribute('aria-selected', 'true');
    const profile = page.getByRole('region', { name: 'Your profile' });
    await expect(profile.getByRole('heading', { level: 1 })).toContainText(role === 'admin' ? /./ : name);
    const classes = page.getByRole('region', { name: role === 'admin' || role === 'hm' ? 'Today in school' : 'Upcoming classes' });
    expect((await classes.boundingBox())!.y).toBeGreaterThan((await profile.boundingBox())!.y);
    await page.screenshot({ path: `test-results/sweep/home-portal-${role}.png`, fullPage: true });
    expect(await axe(page)).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/institution?demo=student');
  await expect(page.getByRole('region', { name: 'Your profile' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/sweep/home-portal-phone.png' });
});

test('an investor visits a demo student’s whole profile', async ({ page }) => {
  await page.goto('/sponsor?demo=1');
  await page.getByRole('button', { name: 'View profile of demo_kavin' }).click();
  const visit = page.getByTestId('visit');
  await expect(visit).toContainText('Nebula Score');
  await expect(visit.getByRole('region', { name: 'Network posts' })).toContainText('first Python project');
  await expect(visit.getByRole('region', { name: 'Institution posts' })).toContainText('fractions');
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/sweep/investor-visit.png', fullPage: true });
  await page.getByRole('button', { name: 'Back to all students' }).click();
  await expect(page.getByTestId('talent')).toHaveCount(7);
});

test('homework, likes, comments and follow work in the demo and move the points', async ({ page }) => {
  test.setTimeout(120_000);
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });
  const roles = page.getByRole('navigation', { name: 'Demo roles' });
  const points = async () => { await tab('My profile').click(); return Number((await page.getByTestId('points').textContent())!.split(' ')[0]); };
  await page.goto('/institution?demo=student');
  const before = await points();

  // The student answers homework, shares a project, follows and comments.
  await tab('Homework').click();
  const maths = page.getByTestId('homework').filter({ hasText: '3x + 5 = 20' });
  await maths.getByLabel('Your answer').fill('x is 5 because three fives are fifteen.');
  await maths.getByRole('button', { name: 'Submit' }).click();
  await expect(maths).toContainText('Submitted');
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/sweep/homework.png', fullPage: true });
  expect(await points()).toBe(before + 8);

  await tab('School Media').click();
  await page.getByLabel('About').selectOption('project');
  await page.getByLabel('Your post').fill('I built a simple bridge model from paper.');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  const nila = page.getByTestId('post').filter({ hasText: 'water cycle' });
  await nila.getByRole('button', { name: /^Like/ }).click();
  await expect(nila.getByRole('button', { name: /^Liked/ })).toBeVisible();
  await nila.getByLabel(/Comment on the post/).fill('Lovely work');
  await nila.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(nila.getByTestId('comment').filter({ hasText: 'Lovely work' })).toBeVisible();
  await nila.getByRole('button', { name: 'Demo Nila' }).click();
  const profile = page.getByRole('region', { name: 'Profile of Demo Nila' });
  await profile.getByRole('button', { name: 'Follow' }).click();
  await expect(profile.getByRole('button', { name: 'Following' })).toBeVisible();
  await expect(profile.getByTestId('followers')).toHaveText('1');
  // The button has just changed colour: measure it once it has settled.
  await page.waitForTimeout(400);
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/sweep/media-likes-follow.png', fullPage: true });

  // A teacher reads the answer and likes the new project; the student earns for it.
  const earned = await points();
  await roles.getByRole('link', { name: 'Teacher' }).click();
  await tab('Homework').click();
  const given = page.getByTestId('homework').filter({ hasText: '3x + 5 = 20' });
  await given.getByText('Read the answers').click();
  await expect(given.getByTestId('submission').filter({ hasText: 'three fives' })).toContainText('Demo Kavin');
  await page.getByLabel('What to do').fill('Draw a neat triangle and name its angles.');
  await page.getByRole('button', { name: 'Post homework' }).click();
  await expect(page.getByTestId('homework').filter({ hasText: 'neat triangle' })).toBeVisible();
  await tab('School Media').click();
  const bridge = page.getByTestId('post').filter({ hasText: 'bridge model' });
  await bridge.getByRole('button', { name: /^Like/ }).click();
  await bridge.getByLabel(/Comment on the post/).fill('Well built');
  await bridge.getByRole('button', { name: 'Comment', exact: true }).click();
  await roles.getByRole('link', { name: 'Student' }).click();
  expect(await points()).toBe(earned + 3);

  await roles.getByRole('link', { name: 'Head Master' }).click();
  await tab('My profile').click();
  await expect(page.getByTestId('league')).toBeVisible();
  await roles.getByRole('link', { name: 'Parent' }).click();
  await tab('School Media').click();
  await expect(page.getByRole('button', { name: /^Like/ })).toHaveCount(0);
});
