/** Play, Courses and the Club, as a student uses them. The AI is the MOCK test double. */
import { expect, test, type Page } from '@playwright/test';

async function register(page: Page, name: string) {
  await page.goto('/onboarding');
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Username', { exact: true }).fill(name);
  await page.getByText('Class 7', { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill('a');
  await page.getByLabel('Student’s password again', { exact: true }).fill('a');
  await page.getByRole('button', { name: 'Start learning' }).click();
  await page.getByTestId('confirm-teacher').click();
  await expect(page.getByRole('heading', { name: `Hello, ${name}`, exact: true })).toBeVisible();
}
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test('all ten games open on a phone, and finishing one starts the daily streak', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await register(page, 'Mala');
  await page.goto('/play');
  await expect(page.getByTestId('streak-days')).toHaveText('0 day streak');
  const cards = page.locator('[data-testid^="game-"]');
  await expect(cards).toHaveCount(10);
  for (let i = 0; i < 10; i++) {
    await cards.nth(i).click();
    await expect(page.locator('.game')).toBeVisible();
    await noSideScroll(page);
    await page.getByRole('button', { name: 'All games' }).click();
  }
  // Quick Maths ends after ten answers, right or wrong.
  await page.getByTestId('game-quick-maths').click();
  for (let i = 0; i < 10; i++) {
    await page.locator('.game-board button').first().click();
    await page.locator('.game').getByRole('button', { name: /Next|Finish|result/i }).click();
  }
  await expect(page.getByTestId('round-over')).toContainText('counts towards your streak');
  await page.getByRole('button', { name: 'All games' }).click();
  await expect(page.getByTestId('streak-days')).toHaveText('1 day streak');
  expect(errors).toEqual([]);
});

test('courses have programming and exam sections, and a topic opens a lesson', async ({ page }) => {
  await register(page, 'Kavi');
  await page.goto('/courses');
  await expect(page.getByRole('heading', { name: 'Programming' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Competitive exams' })).toBeVisible();
  await page.getByRole('button', { name: /^Py\s*Python|Python/ }).click();
  const asked = page.waitForRequest((r) => r.url().endsWith('/api/teach') && r.method() === 'POST');
  await page.getByRole('link', { name: /Loops/ }).click();
  expect((await asked).postDataJSON()).toMatchObject({ course: 'python', message: 'Python programming: teach me Loops' });
  await expect(page.getByTestId('caption')).not.toBeEmpty();
});

test('two students use Nebula Network: project, exam, connect, like, comment, chat, then admin and parent controls', async ({ page, browser, baseURL }) => {
  const id = Date.now().toString(36).slice(-6);
  const bar = (p: Page, name: string) => p.getByRole('navigation', { name: 'Nebula Network' }).getByRole('button', { name });
  const join = async (p: Page, username: string) => {
    // The Nebula username is the Campus username: nothing more to make.
    await register(p, username);
    await p.goto('/club');
    await expect(p.getByRole('navigation', { name: 'Nebula Network' })).toBeVisible();
  };
  await join(page, `asha_${id}`);
  await page.getByLabel('Share a thought').fill('I learnt how magnets work today.');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByTestId('club-post').filter({ hasText: 'magnets' })).toBeVisible();
  await page.getByRole('button', { name: 'Project', exact: true }).click();
  await page.getByLabel('Project name').fill('Times table');
  await page.getByLabel('What does it do?').fill('It prints the table of seven.');
  await page.locator('input[type=file]').setInputFiles({ name: 'table.py', mimeType: 'text/x-python', buffer: Buffer.from('for i in range(1, 11):\n    print(7 * i)\n') });
  await page.getByRole('button', { name: 'Share project' }).click();
  await expect(page.getByTestId('club-post').filter({ hasText: 'Times table' })).toBeVisible();

  // The course page leads to the exam; answering everything gives a result, pass or not.
  await page.goto('/club?exam=python');
  await expect(page.getByRole('heading', { name: 'Python final exam' })).toBeVisible();
  const questions = page.locator('fieldset');
  await expect(questions).toHaveCount(10);
  for (let i = 0; i < 10; i++) await questions.nth(i).locator('input').first().check();
  await page.getByRole('button', { name: 'Submit exam' }).click();
  await expect(page.getByTestId('exam-result')).toContainText('of 10 correct');

  const other = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 } });
  const friend = await other.newPage();
  await join(friend, `ravi_${id}`);
  await bar(friend, 'Network').click();
  await friend.getByLabel('Friend’s username').fill(`asha_${id}`);
  await friend.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(friend.getByText('Waiting for:')).toContainText(`asha_${id}`);
  await noSideScroll(friend);

  await page.goto('/club');
  await bar(page, 'Network').click();
  await page.getByRole('button', { name: 'Accept' }).click();
  await expect(page.getByRole('heading', { name: 'Your connections (1)' })).toBeVisible();

  await bar(friend, 'Home').click();
  const project = friend.getByTestId('club-post').filter({ hasText: 'Times table' });
  await project.getByText('See the code').click();
  await expect(project.locator('pre')).toContainText('print(7 * i)');
  await project.getByRole('button', { name: 'Like', exact: true }).click();
  await expect(project.getByRole('button', { name: 'Like, 1' })).toBeVisible();
  await project.getByRole('button', { name: 'Comment', exact: true }).click();
  await project.getByLabel('Your comment').fill('Great work!');
  await project.getByRole('button', { name: 'Send comment' }).click();
  await expect(project.getByRole('button', { name: 'Comment, 1' })).toBeVisible();
  await noSideScroll(friend);

  await bar(friend, 'Chat').click();
  await friend.getByRole('button', { name: new RegExp(`asha_${id}`) }).click();
  await friend.getByLabel('Message', { exact: true }).fill('Shall we study together?');
  await friend.getByRole('button', { name: 'Send message' }).click();
  await expect(friend.getByRole('log')).toContainText('Shall we study together?');
  await noSideScroll(friend);

  await bar(page, 'Alerts').click();
  await expect(page.getByRole('list', { name: 'Alerts' })).toContainText('sent you a message');
  await page.getByRole('list', { name: 'Alerts' }).getByText('sent you a message').click();
  await expect(page.getByRole('log')).toContainText('Shall we study together?');
  await friend.getByRole('button', { name: 'All chats' }).click();

  // A report reaches the admin page, which opens with the password at the bottom of the home page.
  await bar(friend, 'Home').click();
  const thought = friend.getByTestId('club-post').filter({ hasText: 'magnets' });
  await thought.getByLabel(/More about this post/).click();
  await thought.getByRole('button', { name: 'Report and hide' }).click();
  await expect(thought).toHaveCount(0);
  const owner = await browser.newContext({ baseURL });
  const admin = await owner.newPage();
  await admin.goto('/');
  await admin.getByRole('link', { name: /^Admin/ }).click();
  await admin.getByLabel('Admin password').fill('wrong');
  await admin.getByRole('button', { name: 'Log in' }).click();
  await expect(admin.getByRole('alert').filter({ hasText: 'not right' })).toBeVisible();
  await admin.getByLabel('Admin password').fill('12345');
  await admin.getByRole('button', { name: 'Log in' }).click();
  await expect(admin.getByTestId('admin-report').filter({ hasText: 'magnets' }).first()).toBeVisible();
  await expect(admin.getByTestId('admin-member').filter({ hasText: `ravi_${id}` })).toBeVisible();
  // Deleting cannot be undone, so the moderation password alone is not enough.
  await admin.getByTestId('admin-member').filter({ hasText: `asha_${id}` }).getByRole('button', { name: 'Delete' }).click();
  await admin.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(admin.getByRole('alert').filter({ hasText: 'administrator passcode' })).toBeVisible();
  await admin.getByRole('tab', { name: 'Usage and limits' }).click();
  await admin.getByLabel('Administrator passcode').fill('e2e-admin-passcode');
  await admin.getByRole('button', { name: 'Sign in' }).click();
  await expect(admin.getByTestId('usage-stats')).toBeVisible();
  await admin.getByRole('tab', { name: 'Network' }).click();
  await admin.getByTestId('admin-member').filter({ hasText: `asha_${id}` }).getByRole('button', { name: 'Delete' }).click();
  await admin.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(admin.getByTestId('admin-member').filter({ hasText: `asha_${id}` })).toHaveCount(0);
  await owner.close();

  await bar(friend, 'Profile').click();
  await friend.getByRole('button', { name: 'Delete my Network profile' }).click();
  await friend.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(friend.getByRole('button', { name: 'Open my Network' })).toBeVisible();
  await other.close();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the lesson turns wide, a raised hand is greeted, and a wrong line is crossed at once', async ({ page }) => {
    await register(page, 'Devi');
    await page.goto('/classroom?q=Teach%20me%20fractions');
    await expect(page.getByTestId('caption')).not.toBeEmpty();
    await page.getByRole('button', { name: 'Wide view' }).click();
    await expect(page.getByTestId('classroom')).toHaveAttribute('data-turned', 'true');
    await expect(page.getByTestId('question-form')).toBeInViewport();
    await page.getByRole('button', { name: 'Leave the wide view' }).click();
    await expect(page.getByTestId('classroom')).not.toHaveAttribute('data-turned', 'true');
    await page.getByTestId('raise-hand').click();
    await expect(page.locator('.doubt-say')).toHaveAttribute('data-say', 'Yes? Tell me your doubt.');
    await page.getByLabel(/Type your/).fill('why two parts?');
    await page.keyboard.press('Enter');
    await expect(page.locator('.doubt-asked')).toHaveAttribute('data-q', 'why two parts?');

    await page.goto('/test/written/upload');
    await page.getByRole('button', { name: 'Type the steps instead' }).click();
    await page.getByTestId('typed-steps').fill('27 + 15 = 32');
    await page.getByTestId('check-paper').click();
    await expect(page.locator('.verdict-disc')).toHaveAttribute('data-label', 'Line 1 is wrong');
    await noSideScroll(page);
  });
});
