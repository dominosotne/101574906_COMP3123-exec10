import { test, expect } from '@playwright/test';

test('sign in, manage tasks, inspect Redux, reject a tampered token and sign out', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in to StudyDesk' }).click();
  await expect(page.getByText('Hi, Alikhan')).toBeVisible();
  await expect(page.getByText('Understand Redux data flow', { exact: true })).toBeVisible();
  await page.getByLabel('New task', { exact: true }).fill('Learn Redux with a real API');
  await page.getByRole('button', { name: '+ Add task' }).click();
  await expect(page.getByText('Learn Redux with a real API', { exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Learn Redux with a real API' }).check();
  await expect(page.getByRole('checkbox', { name: 'Learn Redux with a real API' })).toBeEnabled();
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(page.getByText('Learn Redux with a real API', { exact: true })).toBeVisible();
  await expect(page.getByText('Try a JWT-protected request', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Unsubscribe', exact: true }).click();
  const log = await page.locator('.action-log').innerText();
  await page.getByRole('button', { name: 'Active', exact: true }).click();
  await expect(page.getByText('Try a JWT-protected request', { exact: true })).toBeVisible();
  expect(await page.locator('.action-log').innerText()).toBe(log);
  await page.getByRole('button', { name: 'Subscribe', exact: true }).click();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByRole('button', { name: 'Current state', exact: true }).click();
  await expect(page.locator('.state-view')).toContainText('Learn Redux with a real API');
  await page.getByRole('button', { name: 'Verify protected request' }).click();
  await expect(page.getByRole('status')).toContainText('Protected request accepted');
  await page.getByRole('button', { name: 'Try a tampered token' }).click();
  await expect(page.getByRole('status')).toContainText('401: Invalid token');
  await page.getByRole('button', { name: 'Delete Learn Redux with a real API', exact: true }).click();
  await expect(page.getByText('Learn Redux with a real API', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign in to StudyDesk' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('wrong password is rejected and layout fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Sign in to StudyDesk' }).click();
  await expect(page.getByRole('alert')).toContainText('Incorrect email or password');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('an expired short-session token returns the user to sign in', async ({ page }) => {
  test.setTimeout(45000);
  await page.goto('/');
  await page.getByRole('checkbox', { name: 'Use a 30-second token to test expiry' }).check();
  await page.getByRole('button', { name: 'Sign in to StudyDesk' }).click();
  await expect(page.getByText('Hi, Alikhan')).toBeVisible();
  await expect(page.getByText('Understand Redux data flow', { exact: true })).toBeVisible();
  await expect(page.getByText('Expired', { exact: true })).toBeVisible({ timeout: 33000 });
  await page.getByRole('button', { name: 'Verify protected request' }).click();
  await expect(page.getByRole('alert')).toContainText('Your token expired. Sign in again.');
  await expect(page.getByRole('button', { name: 'Sign in to StudyDesk' })).toBeVisible();
});
