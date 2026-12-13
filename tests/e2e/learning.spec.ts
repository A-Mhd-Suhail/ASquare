/**
 * The student's and parent's own journeys: profile and PIN, Learn and Test, tests
 * and reports, books and View Student. The AI is the MOCK test double; reading the
 * uploaded PDF uses this Mac's real reader.
 */
import path from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fastForward, withLearners } from './helpers';

const fixture = (name: string) => path.resolve('tests/fixtures', name);

async function register(page: Page, name: string, pin: string, klass = 'Class 1') {
  await page.goto('/onboarding');
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Child’s nickname').fill(name);
  await page.getByText(klass, { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill(pin);
  await page.getByLabel('Student’s password again', { exact: true }).fill(pin);
  await page.getByRole('button', { name: 'Start learning' }).click();
  // A new student chooses a cartoon teacher next.
  await page.getByTestId('confirm-teacher').click();
  await expect(page.getByRole('heading', { name: `Hello, ${name}`, exact: true })).toBeVisible();
}
const logIn = async (page: Page, pin: string) => {
  await page.getByLabel('Password', { exact: true }).fill(pin);
  await page.getByRole('button', { name: 'Log in' }).click();
};
const stored = (page: Page) => page.evaluate(() => ({ ...localStorage }));

async function parentArea(page: Page, query = '') {
  await page.goto(`/parent${query}`);
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
  await expect(page.getByRole('button', { name: 'Lock and leave' })).toBeVisible();
}

test('a new student makes one profile and comes back with the same PIN', async ({ page, context }) => {
  await register(page, 'Meena', '48213');
  expect(Object.values(await stored(page)).join(' ')).not.toContain('48213');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hello, Meena' })).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Meena. Log in' })).toBeVisible();
  await logIn(page, '11111');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('4 tries left');
  await logIn(page, '48213');
  await expect(page.getByRole('heading', { name: 'Hello, Meena', exact: true })).toBeVisible();

  // A new visit asks again, and opens the same dashboard.
  const later = await context.newPage();
  await later.goto('/dashboard');
  await logIn(later, '48213');
  await expect(later.getByRole('heading', { name: 'Hello, Meena', exact: true })).toBeVisible();
  for (const address of ['/test', '/books', '/progress', '/classroom']) {
    const fresh = await context.newPage();
    await fresh.goto(address);
    await expect(fresh.getByTestId('student-login'), address).toBeVisible();
    await fresh.close();
  }

  // The same name cannot become a second profile.
  await parentArea(page);
  await page.goto('/onboarding');
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Child’s nickname').fill(' meena ');
  await page.getByText('Class 1', { exact: true }).click();
  await page.getByRole('button', { name: 'Start learning' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('already set up');
  await page.getByRole('button', { name: 'Log in as Meena' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Meena. Log in' })).toBeVisible();
  expect(JSON.parse((await stored(page))['avt:v1:profiles'])).toHaveLength(1);
});

test('each student has their own PIN, wrong tries lock, and a parent can reset it', async ({ page }) => {
  await register(page, 'Asha', '48213');
  await parentArea(page);
  await register(page, 'Ravi', '90817', 'Class 2');
  await page.getByTestId('profile-switcher').selectOption({ label: 'Asha, Class 1' });
  await expect(page.getByRole('heading', { name: 'Hello, Asha. Log in' })).toBeVisible();
  for (const left of ['4 tries', '3 tries', '2 tries', '1 try', 'Too many wrong tries']) {
    await logIn(page, '90817');
    await expect(page.getByRole('main').getByRole('alert')).toContainText(left);
  }
  await page.reload();
  await logIn(page, '48213');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Too many wrong tries');

  // Choosing another student and coming back asks for the PIN again.
  await page.getByTestId('profile-switcher').selectOption({ label: 'Ravi, Class 2' });
  await logIn(page, '90817');
  await expect(page.getByRole('heading', { name: 'Hello, Ravi', exact: true })).toBeVisible();
  await page.getByTestId('profile-switcher').selectOption({ label: 'Asha, Class 1' });
  await expect(page.getByTestId('student-login')).toBeVisible();
  await page.getByTestId('profile-switcher').selectOption({ label: 'Ravi, Class 2' });
  await expect(page.getByTestId('student-login')).toBeVisible();
  // And Asha is the one chosen when her PIN is reset below.
  await page.getByTestId('profile-switcher').selectOption({ label: 'Asha, Class 1' });

  await page.goto('/parent');
  const card = page.getByTestId('child').filter({ hasText: 'Asha' });
  await card.getByRole('button', { name: 'Reset student password' }).click();
  await card.getByRole('button', { name: 'Yes, reset' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'password was reset' })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Asha, choose your password' })).toBeVisible();
});

test('Learn and Test are the two main actions', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('link', { name: /^Learn\s*Start a lesson/ })).toBeInViewport();
  await expect(page.getByRole('main').getByRole('link', { name: /^Tests\s*Take a test/ })).toBeInViewport();
  await withLearners(page, [{ grade: 'c2' }]);
  await page.goto('/dashboard');
  const both = page.getByTestId('learn-test').getByRole('link');
  await expect(both).toHaveCount(2);
  await both.filter({ hasText: 'Test' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Test' })).toBeVisible();
});

test('finishing the last lesson of a subject offers its test, and only then', async ({ page }) => {
  test.setTimeout(150_000);
  const [learner] = await withLearners(page, [{ grade: 'c1' }]);
  const topics = ['my-family', 'plants-around-us', 'water', 'my-senses'].map((t) => `c1.evs.myself-and-nature.${t}`);
  const finishLesson = async (topic: string) => {
    await page.goto(`/classroom?topic=${topic}`);
    await expect(page.locator('[data-section="s1"] [data-element]').first()).toBeVisible({ timeout: 30_000 });
    await fastForward(page);
    await page.waitForTimeout(900);
  };
  await finishLesson(topics[0]);
  await expect(page.getByTestId('test-offer')).toHaveCount(0);
  await page.evaluate(([id, done]) => {
    const key = `avt:v1:p:${id as string}:progress`;
    const entries = JSON.parse(localStorage.getItem(key)!) as object[];
    for (const topic of done as string[]) entries.push({ key: topic, title: topic, explored: 1, completed: 1, checksAsked: 0, checksCorrect: 0, lastAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(entries));
  }, [learner.id, topics.slice(1, 3)] as const);
  await finishLesson(topics[3]);
  await expect(page.getByTestId('test-offer')).toContainText('World around us');
  await page.goto('/dashboard');
  await expect(page.getByTestId('test-due')).toHaveCount(1);
  await page.getByRole('link', { name: /Take the World around us.*test/ }).click();
  await expect(page.getByTestId('subject-evs')).toContainText('subject test is ready');
});

/** Sits a test one question at a time. "answer" picks or types the answer for question i; null skips it. */
async function sit(page: Page, count: number, answer: (i: number, question: Locator) => Promise<void> | null) {
  const intro = page.getByTestId('test-intro');
  await expect(intro).toBeVisible();
  await expect(page.getByTestId('question')).toHaveCount(0);
  await page.getByTestId('start-test').click();
  for (let i = 0; i < count; i++) {
    // Only the question being asked is on the page, never the others.
    const question = page.getByTestId('question');
    await expect(question).toHaveCount(1);
    await expect(question).toHaveAttribute('data-index', String(i));
    await expect(page.getByTestId('question-count')).toHaveText(`Question ${i + 1} of ${count}`);
    const doing = answer(i, question);
    if (doing) {
      await doing;
      await page.getByTestId('next').click();
    } else await page.getByTestId('skip').click();
    await expect(page.getByTestId('feedback')).toBeVisible();
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('study-report')).toBeVisible();
}

test('a maths test is marked, reported, saved and retried, and the parent sees the real results', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2', nickname: 'Asha' }, { grade: 'c3', nickname: 'Ravi' }]);
  await page.goto('/test');
  await expect(page.getByText('No tests yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Start Mathematics test' }).click();
  // Every question gets the same unlikely answer first, so the report must show what is right.
  const answerAll = (answers?: string[]) => sit(page, 6, (i, question) => {
    const given = answers?.[i];
    return (async () => {
      const box = question.getByRole('textbox');
      if (await box.count()) await box.fill(given ?? '987654');
      else if (given) await question.getByRole('radio', { name: given, exact: true }).click();
      else await question.getByTestId('option').first().click();
    })();
  });
  await answerAll();
  const reviewed = page.getByTestId('reviewed');
  await expect(reviewed).toHaveCount(6);
  const right = await page.locator('[data-testid="reviewed"][data-verdict="correct"]').count();
  await expect(page.getByTestId('score')).toHaveText(`${right} of 6`);
  await expect(page.getByTestId('result-correct')).toHaveText(String(right));
  const correct: string[] = [];
  for (const item of await reviewed.all()) {
    const answer = item.getByTestId('review-right').locator('strong');
    correct.push((await answer.count()) ? await answer.innerText() : await item.getByTestId('review-given').locator('strong').innerText());
  }
  await page.getByRole('button', { name: 'Retry this test' }).click();
  await answerAll(correct);
  await expect(page.getByTestId('score')).toHaveText('6 of 6');
  await expect(page.getByTestId('accuracy')).toHaveText('100%');
  await page.reload();
  await expect(page.getByTestId('past-test')).toHaveCount(2);
  await page.getByTestId('past-test').first().getByRole('button', { name: 'Review' }).click();
  await expect(page.getByTestId('score')).toHaveText('6 of 6');

  await parentArea(page);
  await page.getByTestId('child').filter({ hasText: 'Asha' }).getByRole('button', { name: 'View student' }).click();
  await expect(page.getByTestId('stat-tests')).toHaveText('2');
  await expect(page.getByTestId('stat-marks')).toHaveText(`${6 + right} of 12`);
  await expect(page.getByTestId('stat-accuracy')).toHaveText(`${Math.round(((6 + right) / 12) * 100)}%`);
  await expect(page.getByTestId('test-history').getByRole('listitem')).toHaveCount(2);
  await page.getByTestId('test-history').getByRole('button', { name: 'See answers and report' }).first().click();
  await expect(page.getByTestId('test-history').getByTestId('reviewed')).toHaveCount(6);
  // The other student has none of this.
  await page.getByRole('group', { name: 'Choose a student' }).getByRole('button', { name: /Ravi/ }).click();
  await expect(page.getByTestId('no-records')).toBeVisible();
  await expect(page.getByTestId('stat-tests')).toHaveText('0');
  await expect(page.getByTestId('stat-accuracy')).toHaveText('No marks yet');
});

test('an AI test (mock) marks written answers and shows the explanation', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test');
  await page.getByRole('button', { name: 'Start World around us (EVS and science) test' }).click();
  await sit(page, 5, async (i, question) => {
    if (i < 2) await question.getByRole('radio', { name: `Right ${i + 1}`, exact: true }).click();
    else if (i < 4) await question.getByRole('radio', { name: `Other ${i + 1}`, exact: true }).click();
    else await question.getByLabel('Your answer').fill('the leaf');
  });
  await expect(page.getByTestId('score')).toHaveText('3 of 5');
  await expect(page.getByTestId('study-report')).toContainText('Test feedback: well done.');
  await expect(page.getByTestId('study-report')).toContainText('Needs practice');
});

test('a test left half way is offered again and carries on at the same question', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  await page.goto('/test');
  await page.getByRole('button', { name: 'Start Mathematics test' }).click();
  await page.getByTestId('start-test').click();
  for (const i of [0, 1]) {
    await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i));
    const box = page.getByTestId('question').getByRole('textbox');
    if (await box.count()) await box.fill('987654'); else await page.getByTestId('option').first().click();
    await page.getByTestId('next').click();
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('question-count')).toHaveText('Question 3 of 6');
  await page.getByRole('button', { name: 'Leave test' }).click();
  await expect(page.getByTestId('resume-test')).toContainText('question 3 of 6');
  await page.reload();
  await expect(page.getByTestId('resume-test')).toContainText('question 3 of 6');
  await page.getByTestId('resume-test').getByRole('button', { name: 'Continue test' }).click();
  await expect(page.getByTestId('welcome-back')).toContainText('You are on question 3 of 6');
  await page.getByTestId('start-test').click();
  await expect(page.getByTestId('question')).toHaveAttribute('data-index', '2');
  await page.getByRole('button', { name: 'Leave test' }).click();
  await page.getByTestId('resume-test').getByRole('button', { name: 'Start again' }).click();
  await expect(page.getByTestId('resume-test')).toHaveCount(0);
});

test('a PDF is read, taught from, tested from, shown to the parent and removed', async ({ page }) => {
  test.setTimeout(240_000);
  await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Upload Your Books / Syllabus (Optional)' })).toBeVisible();
  await page.getByRole('link', { name: 'Open my books' }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not really a pdf') });
  await expect(page.getByTestId('upload-failed')).toContainText('Only PDF, JPG and PNG');
  await expect(page.getByTestId('book')).toHaveCount(0);
  await page.getByLabel('Name of the book (optional)').fill('My science book');
  await page.locator('input[type="file"]').setInputFiles(fixture('book.pdf'));
  await expect(page.getByTestId('upload-done')).toContainText('2 of 2 pages read', { timeout: 200_000 });
  const book = page.getByTestId('book');
  await book.getByRole('button', { name: 'See the words' }).click();
  await expect(page.getByTestId('page-text')).toContainText('root holds the plant');
  await book.getByLabel('Page').selectOption('2');
  await expect(page.getByTestId('page-text')).toContainText('farmer grows our food');
  await book.getByRole('link', { name: 'Learn this page' }).click();
  await expect(page.getByTestId('from-book')).toContainText('page 2');
  await expect(page.getByTestId('source')).toHaveText('Test mode answer');

  await page.goto('/test');
  await page.getByRole('button', { name: 'Test me on this book' }).click();
  // Nothing is answered: every question is skipped and shown as skipped, with its page.
  await sit(page, 5, () => null);
  await expect(page.getByTestId('result-skipped')).toHaveText('5');
  await expect(page.getByTestId('study-report')).toContainText('(page ');

  await parentArea(page, '?tab=report');
  await expect(page.getByTestId('books-list')).toContainText('My science book');
  await page.goto('/books');
  await page.getByTestId('book').getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Yes, remove' }).click();
  await expect(page.getByText('No books yet.')).toBeVisible();
});

test('the new screens fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  for (const address of ['/', '/dashboard', '/test', '/test/written', '/books', '/onboarding', '/about']) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await fits(), address).toBe(true);
  }
  await parentArea(page);
  for (const tab of ['Children', 'View student', 'Permission and privacy', 'Usage and limits', 'Setup and status', 'Sound and voice', 'Account and data']) {
    const button = page.getByRole('tab', { name: tab });
    await expect(button).toBeInViewport();
    await button.click();
    await page.waitForTimeout(300);
    expect(await fits(), tab).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('the parent chooses Groq or Gemini for each student (server answers imitated)', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  const notice = (teacher: string) => ({
    version: '2026-12-01', granted: teacher === 'gemini' ? [] : ['teaching'], stale: [], grantedAt: teacher === 'gemini' ? null : '2026-12-02T00:00:00Z', codeRequired: false, canGrant: true,
    teachers: [{ id: 'groq', name: 'Groq' }, { id: 'gemini', name: 'Google Gemini' }], teacher,
    items: [{ purpose: 'teaching', title: 'AI teacher', provider: teacher === 'gemini' ? 'Google Gemini' : 'Groq', data: 'Imitation text for this test.', terms: [] }],
  });
  const asked: string[] = [];
  let posted: Record<string, unknown> | null = null;
  await page.route('**/api/consent**', async (route) => {
    const request = route.request();
    if (request.method() === 'POST') { posted = request.postDataJSON() as Record<string, unknown>; return route.fulfill({ json: { ok: true, grantedAt: '2026-12-02T00:00:00Z' } }); }
    const teacher = new URL(request.url()).searchParams.get('teacher') ?? 'groq';
    asked.push(teacher);
    return route.fulfill({ json: notice(teacher) });
  });
  await parentArea(page, '?tab=privacy');
  const panel = page.getByRole('region', { name: 'Permission for Asha' });
  const choice = panel.getByTestId('teacher-choice');
  await expect(choice).toHaveValue('groq');
  await expect(panel.getByTestId('state-teaching')).toHaveAttribute('data-state', 'granted');

  await choice.selectOption('gemini');
  await expect(panel).toContainText('AI teacher: Google Gemini');
  // Nothing is saved by choosing; the other teacher's permission is not carried over.
  await expect(panel.getByTestId('state-teaching')).toHaveAttribute('data-state', 'not-granted');
  expect(posted).toBeNull();
  expect(asked.at(-1)).toBe('gemini');

  await panel.getByRole('checkbox', { name: /AI teacher: Google Gemini/ }).check();
  await panel.getByLabel(/I am 18 or older/).check();
  await panel.getByRole('button', { name: 'Give permission' }).click();
  await expect.poll(() => posted).toMatchObject({ studentRef: expect.any(String), teacher: 'gemini', purposes: ['teaching'], adult: true });
});
