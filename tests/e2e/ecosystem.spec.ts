/**
 * One login for School and My Study Room, the learning style bar, S-Book, and learning settings that never move a
 * student's official class. Everything runs on demos or on the mock server: no real AI, no real school.
 */
import { expect, test } from '@playwright/test';
import { boardElements, finish, room, spoken, withLearners } from './helpers';

const ID = '11111111-1111-4111-8111-111111111111';
const prefs = (style: string) => ({ key: `nebula:prefs:${ID}`, value: JSON.stringify({ style, subjects: [], extraLevels: [], topics: [] }) });

test('the student demo asks School or My Study Room, and the top bar switches between them', async ({ page }) => {
  await page.goto('/institution?demo=student&chooser=1');
  const chooser = page.getByTestId('chooser');
  await expect(chooser).toBeVisible();
  await expect(chooser.getByTestId('choose-school')).toContainText('School');
  await expect(chooser.getByTestId('choose-study')).toContainText('My Study Room');
  await chooser.getByTestId('choose-school').click();
  await expect(page.getByRole('tab', { name: 'S-Book (marks)' })).toBeVisible();
  // The visible switch in the top bar opens the (demo) Study Room without another login.
  await page.getByTestId('switch-study').click();
  await expect(page).toHaveURL(/\/demo\/study/);
  await expect(page.getByTestId('demo-bar')).toBeVisible();
});

test('S-Book is on the student, teacher, parent and admin screens and the Head Master has none', async ({ page }) => {
  for (const [role, has] of [['student', true], ['teacher', true], ['parent', true], ['admin', true], ['hm', false]] as const) {
    await page.goto(`/institution?demo=${role}`);
    await expect(page.getByRole('tablist', { name: 'Sections' })).toBeVisible();
    await expect(page.getByRole('tab', { name: /S-Book/ }), role).toHaveCount(has ? 1 : 0);
    await expect(page.getByRole('tab', { name: /G-Book/ })).toHaveCount(0);
  }
  await page.goto('/institution?demo=student&open=school');
  await page.getByRole('tab', { name: /S-Book/ }).click();
  await expect(page.getByTestId('sbook').first()).toBeVisible();
});

test('the demo study room shows the same answer in each learning style', async ({ page }) => {
  await page.goto('/demo/study');
  await page.getByRole('button', { name: 'Lesson', exact: true }).click();
  const preview = page.getByTestId('style-preview');
  await expect(preview).toHaveAttribute('data-style', 'animation');
  await page.getByTestId('style-writing').click();
  await expect(page.getByTestId('preview-written')).toContainText('An equation is a balance.');
  await page.getByTestId('style-audio').click();
  await expect(page.getByTestId('preview-audio')).toBeVisible();
});

test('writing only: a lesson with written text, no drawings and no speech, remembered after a reload', async ({ page }) => {
  await withLearners(page, [{ id: ID, grade: 'c3' }]);
  const { key, value } = prefs('writing');
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, value]);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await expect(page.getByTestId('style-bar')).toHaveAttribute('data-style', 'writing');
  await expect(page.getByTestId('mute')).toBeDisabled();
  await finish(page);
  expect(await spoken(page)).toBe('');
  // Only the title and written lines (ids ending w0, w1…), or typed equations: no pictures.
  const elements = await boardElements(page);
  expect(elements.length).toBeGreaterThan(2);
  expect(elements.filter((e) => !/\/(title|[a-z0-9]+w\d|[a-z0-9]+-equation)$/.test(e))).toEqual([]);
  await page.reload();
  await expect(page.getByTestId('style-bar')).toHaveAttribute('data-style', 'writing');
});

test('audio: spoken, with a podcast card and almost nothing on the board; animation: pictures and speech', async ({ page }) => {
  await withLearners(page, [{ id: ID, grade: 'c3' }]);
  const { key, value } = prefs('audio');
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seen')) { localStorage.setItem(k, v); sessionStorage.setItem('seen', '1'); } }, [key, value]);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(page.getByTestId('podcast')).toBeVisible();
  await finish(page);
  expect((await spoken(page)).length).toBeGreaterThan(20);
  expect((await boardElements(page)).length).toBeLessThanOrEqual(1);
  // The same child switches back to animation: the next lesson draws again.
  await page.getByTestId('style-animation').click();
  await expect(page.getByTestId('podcast')).toHaveCount(0);
  await page.goto('/classroom?q=Teach%20me%20shapes');
  await expect(page.locator('[data-section] [data-element]').first()).toBeVisible();
  await finish(page);
  expect((await boardElements(page)).length).toBeGreaterThan(1);
});

test('learning settings keep the class: exploring another class does not change it', async ({ page }) => {
  await withLearners(page, [{ id: ID, grade: 'c3' }]);
  await page.goto('/settings');
  const box = page.getByTestId('learning-settings');
  await expect(box.getByTestId('official-class')).toContainText('Class 3');
  await box.getByTestId('explore-c5').click();
  await box.getByTestId('style-audio').click();
  await expect(box.getByTestId('official-class')).toContainText('Class 3');
  await expect(box.getByTestId('official-class')).toContainText('never change your class');
  await page.reload();
  await expect(page.getByTestId('learning-settings').getByTestId('explore-c5')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('learning-settings').getByTestId('official-class')).toContainText('Class 3');
  await page.goto('/classroom');
  await expect(page.getByTestId('style-bar')).toHaveAttribute('data-style', 'audio');
});

test('a student sees the pop-up quiz, answers it once and gets Classroom Points', async ({ page }) => {
  await page.goto('/institution?demo=student&open=school');
  const popup = page.getByTestId('quiz-popup');
  await expect(popup).toBeVisible();
  await popup.getByTestId('quiz-choice-0').click();
  await expect(page.getByTestId('quiz-result')).toContainText(/point/i);
});

test('Classroom Bird: teacher writes an observation, Head Master reviews it, and the audit log shows who looked', async ({ page }) => {
  await page.goto('/institution?demo=teacher');
  await page.getByRole('tab', { name: 'Classroom reports' }).click();
  const bird = page.getByTestId('bird');
  await expect(bird.getByTestId('bird-basis')).toContainText(/never proof/i);
  await expect(bird.getByTestId('coverage').first()).toBeVisible();
  await bird.getByLabel('Note 1', { exact: true }).fill('Two students talked for about 3 minutes');
  await bird.getByRole('button', { name: 'Send for review' }).click();
  await expect(bird.getByTestId('observations')).toContainText('Waiting for review');
  await page.goto('/institution?demo=hm');
  await page.getByRole('tab', { name: 'Classroom reports' }).click();
  await expect(page.getByTestId('bird')).toBeVisible();
  await expect(page.getByTestId('audit')).toBeVisible();
  await expect(page.getByTestId('bubbles')).toContainText('has not been tested');
});

test('a recruiter describes who they need in plain words and gets reasons', async ({ page }) => {
  await page.goto('/talent?demo=1');
  const needs = page.getByTestId('needs');
  await needs.getByRole('textbox').fill('someone who can build a website and explain it clearly');
  await needs.getByRole('button', { name: 'Find students' }).click();
  await expect(page.getByTestId('needs-results').or(needs.getByText(/no student|nobody|no match/i)).first()).toBeVisible();
});

test('students can find peers to work with in the network demo', async ({ page }) => {
  await page.goto('/demo/network');
  await page.getByRole('navigation', { name: 'Nebula Network' }).getByRole('button', { name: 'Network' }).click();
  await expect(page.getByTestId('peer-finder')).toBeVisible();
  await expect(page.getByTestId('collab-open')).toBeVisible();
});
