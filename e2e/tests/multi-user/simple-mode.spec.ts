import fs from 'fs';
import { test, expect, type Page } from '@playwright/test';

// Household only mode and partner links (docs/HOUSEHOLDS.md): the administrator adds Alex
// starting in Household only; Alex, on a phone, joins the owner's household in one step, adds an
// expense, uploads a mock ING file, sorts it (claims the entry the owner recorded, shares one,
// sets one aside), and both people see the same balance. The owner claims Alex's entry the other
// way, Alex settles up, then switches to the full app with everything in place.
// Runs after people.spec.ts on the same gateway, or on its own. Made-up people and data only.

test.describe.configure({ mode: 'serial' });

const OWNER_PASSWORD = 'simple mode owner phrase';
/** The owner's password at the end of people.spec.ts (its forgotten-password test) */
const PEOPLE_SPEC_OWNER_PASSWORD = 'a brand new phrase';
const ALEX_PASSWORD = 'alex partner phrase';
const BUDGET_WORDS = ['envelope', 'account', 'category', 'register', 'reconcile', 'pool'];

let owner: Page;
let partner: Page;
let invitation = '';
let groupId = '';
let linkId = '';

// Alex's new budget has no currency chosen yet, so amounts show as A$90 there

/** Today as the bank writes it (DD/MM/YYYY) and as Allotment stores it */
const now = new Date();
const pad = (n: number) => String(n).padStart(2, '0');
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const bankDay = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
const ING_FILE = [
  'Date,Description,Credit,Debit,Balance',
  `${bankDay},WOOLWORTHS 1234,,-90.00,1910.00`,
  `${bankDay},CHEMIST WAREHOUSE,,-30.00,1880.00`,
  `${bankDay},MY GYM,,-50.00,1830.00`,
  `${bankDay},SALARY,1000.00,,2830.00`,
].join('\n');
const ingUpload = { name: 'ing-export.csv', mimeType: 'text/csv', buffer: Buffer.from(ING_FILE) };

/** The latest code printed in the gateway's log (setup, or a password reset) */
function lastCode(after: RegExp) {
  const log = fs.readFileSync(process.env.E2E_MULTI_USER_LOG!, 'utf8');
  const lines = log.split('\n').filter((l) => after.test(l) || /^\s+[A-Z2-9]{4}-/.test(l));
  const codes = lines.join('\n').match(/[A-Z2-9]{4}(?:-[A-Z2-9]{4}){3}/g);
  if (!codes) throw new Error(`No code in the gateway log:\n${log}`);
  return codes.at(-1)!;
}

async function visibleWords(page: Page) {
  return (await page.locator('body').innerText()).toLowerCase();
}

async function register(page: Page) {
  return (await (await page.request.get(`/api/shared-households/${linkId}/register`)).json()) as {
    people: { name: string; balance: number }[];
  };
}

test.beforeAll(async ({ browser }) => {
  owner = await (await browser.newContext()).newPage();
  partner = await (
    await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
  ).newPage();
});
test.afterAll(async () => {
  await owner.context().close();
  await partner.context().close();
});

test('the administrator adds Alex to start in Household only', async ({ baseURL }) => {
  await owner.goto(`${baseURL}/`);
  const status = await (await owner.request.get('/api/auth/status')).json();
  if (status.needsSetup) {
    await owner.getByLabel('Your name').fill('Tristan');
    await owner.getByLabel('Setup code').fill(lastCode(/setup code/i));
    await owner.getByLabel('New password').fill(OWNER_PASSWORD);
    await owner.getByLabel('Confirm password').fill(OWNER_PASSWORD);
    await owner.getByRole('button', { name: 'Create password' }).click();
  } else {
    // Set up already: by people.spec.ts, which leaves the owner's password reset to this one
    // (a new reset code can't be sent again within the minute)
    const signedIn = await owner.request.post('/api/auth/login', {
      data: { name: 'Tristan', password: PEOPLE_SPEC_OWNER_PASSWORD },
    });
    expect(signedIn.status()).toBe(204);
  }
  await expect
    .poll(async () => (await (await owner.request.get('/api/auth/status')).json()).authenticated)
    .toBe(true);
  await owner.goto(`${baseURL}/settings?tab=server`);
  await owner.getByLabel("New person's name").fill('Alex');
  await owner.getByText('Start in Household only').click();
  await owner.getByRole('button', { name: 'Add person' }).click();
  const added = owner.getByRole('status').filter({ hasText: 'invitation code' });
  await expect(added).toContainText('Alex has a budget of their own', { timeout: 60_000 });
  invitation = (await added.textContent())!.match(/[A-Z2-9]{4}(?:-[A-Z2-9]{4}){3}/)![0];
});

test('Alex lands on the simple screen on a phone, with nothing else of the app', async ({
  baseURL,
}) => {
  await partner.goto(`${baseURL}/`);
  await partner.getByRole('button', { name: 'I have an invitation' }).click();
  await partner.getByLabel('Name').fill('Alex');
  await partner.getByLabel('Invitation code').fill(invitation);
  await partner.getByLabel('New password').fill(ALEX_PASSWORD);
  await partner.getByLabel('Confirm password').fill(ALEX_PASSWORD);
  await partner.getByRole('button', { name: 'Set password and sign in' }).click();
  await expect(partner).toHaveURL(/\/split$/);
  await expect(partner.getByRole('button', { name: 'Settings' })).toBeVisible();
  await expect(partner.getByRole('navigation')).toHaveCount(0);
  const words = await visibleWords(partner);
  for (const word of BUDGET_WORDS) expect(words).not.toContain(word);
  expect(await partner.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
  for (const path of ['/budget', '/welcome', '/household']) {
    await partner.goto(`${baseURL}${path}`);
    await expect(partner).toHaveURL(/\/split$/);
  }
});

test('Alex joins the owner’s household in one step', async () => {
  // The owner keeps a household with Alex and asks to combine it
  const home = await (
    await owner.request.post('/api/households', {
      data: { name: 'Home with Alex', currency: 'AUD', people: ['Tristan', 'Alex'], selfIndex: 0 },
    })
  ).json();
  groupId = home.group.id;
  const alexHere = home.people.find((p: { name: string }) => p.name === 'Alex').id;
  const sharing = await (await owner.request.get('/api/shared-households')).json();
  const alex = sharing.people.find((p: { name: string }) => p.name === 'Alex');
  const asked = await owner.request.post('/api/shared-households', {
    data: { partnerId: alex.id, groupId, partnerPersonId: alexHere },
  });
  expect(asked.status()).toBe(201);
  linkId = (await asked.json()).id;

  await partner.reload();
  await expect(partner.getByText('Tristan wants to share expenses with you')).toBeVisible();
  await partner.getByRole('button', { name: 'Join Home with Alex' }).click();
  await expect(partner.getByText('All square')).toBeVisible();

  // The owner records groceries Alex paid
  await owner.request.post(`/api/households/${groupId}/events`, {
    data: {
      kind: 'expense',
      date: today,
      description: 'Woolworths groceries',
      amount: 9_000,
      payerId: alexHere,
      mode: 'equal',
      shares: home.people.map((p: { id: string }) => ({ personId: p.id, value: 1 })),
    },
  });
});

test('Alex adds an expense by hand', async () => {
  await partner.getByRole('button', { name: 'Add expense' }).click();
  const sheet = partner.getByRole('dialog', { name: 'Add expense' });
  await sheet.getByLabel('Amount', { exact: true }).fill('40.00');
  await sheet.getByLabel('What', { exact: true }).fill('Coffee');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();
  await expect(partner.getByRole('button', { name: /Coffee/ })).toBeVisible();
});

test('Alex uploads an ING file and sorts it: claim, share and not shared', async () => {
  await partner.getByLabel('Bank file to upload').setInputFiles(ingUpload);
  const pile = partner.getByRole('dialog', { name: 'Payments to sort' });
  await expect(pile).toBeVisible({ timeout: 15_000 });
  await expect(partner.getByText('Map columns')).toHaveCount(0);
  await pile.getByRole('button', { name: 'Close' }).first().click();
  await expect(partner.getByRole('button', { name: '3 payments to sort' })).toBeVisible();

  // The same file again adds nothing
  await partner.getByLabel('Bank file to upload').setInputFiles(ingUpload);
  await expect(partner.getByRole('button', { name: 'Upload', exact: true })).toBeEnabled({
    timeout: 15_000,
  });
  await expect(partner.getByRole('button', { name: '3 payments to sort' })).toBeVisible();

  await partner.getByRole('button', { name: '3 payments to sort' }).click();
  for (let i = 0; i < 3; i++) {
    const card = pile.getByRole('article');
    const name = (await card.getByRole('heading').textContent())!.trim();
    if (name === 'WOOLWORTHS 1234') {
      await expect(card).toContainText(
        /Tristan recorded “Woolworths groceries A?\$90(\.00)?, you paid”/,
      );
      await card.getByRole('button', { name: 'Yes, that’s it' }).click();
    } else if (name === 'CHEMIST WAREHOUSE') {
      await card.getByRole('button', { name: 'Share 50/50' }).click();
    } else {
      expect(name).toBe('MY GYM');
      await card.getByRole('button', { name: 'Not shared' }).click();
    }
    await expect(card.getByRole('heading', { name, exact: true })).toHaveCount(0);
  }
  await expect(pile.getByText('All sorted.')).toBeVisible();
  await expect(pile).not.toContainText('SALARY');
  await partner.keyboard.press('Escape');
});

test('both people see the same balance; the claimed entry shows Alex’s payment', async ({
  baseURL,
}) => {
  // Alex paid $90 + $40 + $30, all split equally: Tristan owes Alex $80
  await expect(partner.getByText('Tristan owes you')).toBeVisible();
  await expect(partner.getByText(/^A?\$80(\.00)?$/)).toBeVisible();
  const mine = await register(partner);
  const theirs = await register(owner);
  expect(theirs.people.map((p) => [p.name, p.balance])).toEqual(
    mine.people.map((p) => [p.name, p.balance]),
  );
  expect(mine.people.find((p) => p.name === 'Alex')!.balance).toBe(8_000);

  // The owner's own entry says Alex linked a payment to it (Overview's statement)
  await owner.goto(`${baseURL}/household?household=${groupId}`);
  await expect(
    owner.getByText("Linked on Alex's side").locator('visible=true').first(),
  ).toBeVisible();
  // The combined view (Settings tab) shows Alex's payee, not a possible duplicate
  await owner.goto(`${baseURL}/household?household=${groupId}&tab=settings`);
  const claimed = owner.getByRole('button', { name: /WOOLWORTHS 1234/ });
  await expect(claimed).toContainText("Alex's payment");
  await expect(claimed.getByLabel('Possible duplicate')).toHaveCount(0);
});

test('the owner claims Alex’s entry the other way', async ({ baseURL }) => {
  await partner.getByRole('button', { name: 'Add expense' }).click();
  const sheet = partner.getByRole('dialog', { name: 'Add expense' });
  await sheet.getByLabel('Amount', { exact: true }).fill('50.00');
  await sheet.getByLabel('What', { exact: true }).fill('Hoyts cinema');
  await sheet
    .getByRole('group', { name: 'Paid by' })
    .getByRole('button', { name: 'Tristan' })
    .click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();

  const everyday = (
    (await (await owner.request.get('/api/accounts')).json()) as { id: string; name: string }[]
  ).find((a) => a.name === 'Owner everyday');
  const accountId =
    everyday?.id ??
    (
      await (
        await owner.request.post('/api/accounts', {
          data: { name: 'Owner everyday', type: 'checking', startingBalance: 50_000 },
        })
      ).json()
    ).id;
  await owner.request.post('/api/transactions', {
    data: { accountId, date: today, amount: -5_000, payeeName: 'HOYTS' },
  });
  await owner.goto(`${baseURL}/household?household=${groupId}&tab=settings`);
  const toClaim = owner.getByRole('list', { name: 'Entries to claim' });
  await expect(toClaim).toContainText('Hoyts cinema');
  await toClaim.getByRole('button', { name: 'Claim your payment for Hoyts cinema' }).click();
  await expect(toClaim).toHaveCount(0);

  // Alex owes $25 of the cinema: Tristan owes Alex $55 on both sides
  await partner.reload();
  await expect(partner.getByText('Tristan owes you')).toBeVisible();
  await expect(partner.getByText(/^A?\$55(\.00)?$/)).toBeVisible();
  expect((await register(owner)).people.find((p) => p.name === 'Alex')!.balance).toBe(5_500);
});

test('Alex settles up and both are square', async () => {
  await partner.getByRole('button', { name: 'Settle up' }).click();
  const sheet = partner.getByRole('dialog', { name: 'Settle up' });
  await sheet.getByRole('button', { name: /^Record: Tristan pays you A?\$55(\.00)?$/ }).click();
  await partner.keyboard.press('Escape');
  await expect(partner.getByText('All square')).toBeVisible();
  for (const p of (await register(owner)).people) expect(p.balance).toBe(0);
});

test('Alex can clear a stale match after a reload when the owner edits or removes a claimed entry', async () => {
  const home = await (await owner.request.get(`/api/households/${groupId}`)).json();
  const groceries = (home.events as { id: string; description: string; payerId: string }[]).find(
    (e) => e.description === 'Woolworths groceries',
  )!;

  // Owner changes amount -> after reload, EntrySheet offers Clear match AND main screen shows it
  const edited = await owner.request.put(`/api/households/${groupId}/events/${groceries.id}`, {
    data: {
      kind: 'expense',
      date: today,
      description: 'Woolworths groceries',
      amount: 9_500,
      payerId: groceries.payerId,
      mode: 'equal',
      shares: home.people.map((p: { id: string }) => ({ personId: p.id, value: 1 })),
    },
  });
  expect(edited.status()).toBe(200);
  await partner.reload();
  await expect(partner.getByRole('region', { name: 'Matches to clear' })).toContainText(
    'Tristan changed an entry matched to your payment',
  );
  await partner.getByRole('button', { name: /Woolworths groceries/ }).click();
  await expect(partner.getByRole('button', { name: 'Clear match', exact: true })).toBeVisible();
  await partner.keyboard.press('Escape');

  // Owner removes the entry completely -> gone from Recent, still recoverable on main screen
  const removed = await owner.request.delete(`/api/households/${groupId}/events/${groceries.id}`);
  expect(removed.status()).toBe(200);
  await partner.reload();
  const staleRegion = partner.getByRole('region', { name: 'Matches to clear' });
  await expect(staleRegion).toContainText('Tristan removed an entry matched to your payment');
  await staleRegion.getByRole('button', { name: 'Clear match for WOOLWORTHS 1234' }).click();
  await expect(staleRegion).toHaveCount(0);
  // The payment returns to the sorting pile once its stale claim is cleared
  await expect(partner.getByRole('button', { name: '1 payment to sort' })).toBeVisible();
});

test('Alex can match an incoming repayment when the balance is already square', async () => {
  // Clear any leftover payment in the sorting pile first (from the stale-claim test above)
  const home = await (await owner.request.get(`/api/households/${groupId}`)).json();
  const alexHere = (home.people as { id: string; name: string }[]).find((p) => p.name === 'Alex')!;
  const tristanHere = (home.people as { id: string; name: string }[]).find(
    (p) => p.name === 'Tristan',
  )!;
  // Re-record a $20 expense paid by Alex and Tristan's $10 repayment on Tristan's side so balance is square
  // Wait: first make sure balance is currently square by settling whatever is owed if needed:
  const currentReg = await register(partner);
  const alexBal = currentReg.people.find((p) => p.name === 'Alex')!.balance;
  if (alexBal !== 0) {
    // Re-add the $90 Woolworths expense that was removed in the stale-claim test so we return to $0
    await owner.request.post(`/api/households/${groupId}/events`, {
      data: {
        kind: 'expense',
        date: today,
        description: 'Woolworths groceries',
        amount: 9_000,
        payerId: alexHere.id,
        mode: 'equal',
        shares: home.people.map((p: { id: string }) => ({ personId: p.id, value: 1 })),
      },
    });
  }
  await owner.request.post(`/api/households/${groupId}/events`, {
    data: {
      kind: 'expense',
      date: today,
      description: 'Bakery',
      amount: 2_000,
      payerId: alexHere.id,
      mode: 'equal',
      shares: home.people.map((p: { id: string }) => ({ personId: p.id, value: 1 })),
    },
  });
  const repaid = await owner.request.post(`/api/households/${groupId}/events`, {
    data: {
      kind: 'settlement',
      date: today,
      description: 'Repayment from Tristan',
      amount: 1_000,
      payerId: tristanHere.id,
      recipientId: alexHere.id,
    },
  });
  expect(repaid.status()).toBe(201);

  // Alex uploads an ING CSV containing the incoming $10 repayment while balance is square
  const incomingCsv = [
    'Date,Description,Credit,Debit,Balance',
    `${bankDay},TRISTAN REPAYMENT,10.00,,2840.00`,
  ].join('\n');
  await partner.getByLabel('Bank file to upload').setInputFiles({
    name: 'ing-repayment.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(incomingCsv),
  });

  // Balance is All square (Settle up is hidden), yet Repayments to match offers the incoming claim
  await expect(partner.getByText('All square')).toBeVisible();
  await expect(partner.getByRole('button', { name: 'Settle up' })).toHaveCount(0);
  const repayRegion = partner.getByRole('region', { name: 'Repayments to match' });
  await expect(repayRegion).toContainText(/Tristan recorded paying you A?\$10(\.00)?/);
  await repayRegion.getByRole('button', { name: /Yes, that’s it/ }).click();
  await expect(repayRegion).toHaveCount(0);
});

test('Alex can split an expense by exact amounts on a newly joined household', async () => {
  await partner.getByRole('button', { name: 'Add expense' }).click();
  const sheet = partner.getByRole('dialog', { name: 'Add expense' });
  await sheet.getByLabel('Amount', { exact: true }).fill('100.00');
  await sheet.getByLabel('What', { exact: true }).fill('Dinner');
  await sheet.getByRole('group', { name: 'For' }).getByRole('button', { name: 'Other…' }).click();
  await sheet.getByLabel('Split', { exact: true }).selectOption('exact');
  await sheet.getByLabel("Alex's amount").fill('30');
  await sheet.getByLabel("Tristan's amount").fill('70');
  await sheet.getByRole('button', { name: 'Use this split' }).click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();

  await partner.getByRole('button', { name: /Dinner/ }).click();
  const detail = partner.getByRole('dialog', { name: 'Dinner' });
  await expect(detail).toContainText(/You\s*A?\$30(\.00)?/);
  await expect(detail).toContainText(/Tristan\s*A?\$70(\.00)?/);
  await partner.keyboard.press('Escape');
});

test('Alex adds an expense just for Tristan', async () => {
  const before = (await register(partner)).people.find((p) => p.name === 'Alex')!.balance;
  await partner.getByRole('button', { name: 'Add expense' }).click();
  const sheet = partner.getByRole('dialog', { name: 'Add expense' });
  await sheet.getByLabel('What', { exact: true }).fill('Tristan’s gift');
  await sheet
    .getByRole('group', { name: 'For' })
    .getByRole('button', { name: 'Just Tristan' })
    .click();
  await expect(sheet).toContainText('Tristan owes you the whole amount');
  // Typing Amount updates the live summary and enables Save immediately without blurring first
  await sheet.getByLabel('Amount', { exact: true }).fill('40.00');
  await expect(sheet).toContainText(/Tristan owes you the whole A?\$40(\.00)?/);
  await expect(sheet.getByRole('button', { name: 'Save' })).toBeEnabled();
  const words = await visibleWords(partner);
  for (const word of BUDGET_WORDS) expect(words).not.toContain(word);
  expect(await partner.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet).toBeHidden();

  const mine = await register(partner);
  const theirs = await register(owner);
  expect(mine.people.find((p) => p.name === 'Alex')!.balance - before).toBe(4_000);
  expect(theirs.people.map((p) => [p.name, p.balance])).toEqual(
    mine.people.map((p) => [p.name, p.balance]),
  );

  // Reopening the sheet starts at Both again
  await partner.getByRole('button', { name: 'Add expense' }).click();
  await expect(
    sheet.getByRole('group', { name: 'For' }).getByRole('button', { name: 'Both' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await partner.keyboard.press('Escape');
});

test('Alex shares a payment for Tristan from the pile and undoes it', async () => {
  // Dismiss the leftover payment from the stale-claim test so BOOKSHOP is the only card
  const existingPile = partner.getByRole('button', { name: '1 payment to sort' });
  if (await existingPile.isVisible()) {
    await existingPile.click();
    const pile = partner.getByRole('dialog', { name: 'Payments to sort' });
    await pile.getByRole('button', { name: 'Not shared' }).click();
    await expect(pile.getByText('All sorted.')).toBeVisible();
    await partner.keyboard.press('Escape');
    await expect(pile).toBeHidden();
  }

  const before = (await register(partner)).people.find((p) => p.name === 'Alex')!.balance;
  const bookshopCsv = [
    'Date,Description,Credit,Debit,Balance',
    `${bankDay},BOOKSHOP,,-25.00,2815.00`,
  ].join('\n');
  await partner.getByLabel('Bank file to upload').setInputFiles({
    name: 'ing-bookshop.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(bookshopCsv),
  });
  const pile = partner.getByRole('dialog', { name: 'Payments to sort' });
  await expect(pile).toBeVisible({ timeout: 15_000 });
  const card = pile.getByRole('article');
  await expect(card).toContainText('BOOKSHOP');
  const words = await visibleWords(partner);
  for (const word of BUDGET_WORDS) expect(words).not.toContain(word);
  expect(await partner.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
  await card.getByRole('button', { name: 'For Tristan' }).click();
  await expect(pile.getByText('All sorted.')).toBeVisible();
  expect((await register(partner)).people.find((p) => p.name === 'Alex')!.balance - before).toBe(
    2_500,
  );

  // Undo restores the balance and puts BOOKSHOP back in the pile
  await partner.getByTestId('undo-toast').getByRole('button', { name: 'Undo' }).click();
  await expect
    .poll(async () => (await register(partner)).people.find((p) => p.name === 'Alex')!.balance)
    .toBe(before);
  await partner.keyboard.press('Escape');
  await expect(pile).toBeHidden();
  await expect(partner.getByRole('button', { name: '1 payment to sort' })).toBeVisible();

  // Leave the pile clean for later tests
  await partner.getByRole('button', { name: '1 payment to sort' }).click();
  await expect(pile).toBeVisible();
  await pile.getByRole('button', { name: 'Not shared' }).click();
  await expect(pile.getByText('All sorted.')).toBeVisible();
  await partner.keyboard.press('Escape');
});

test('Alex sees errors when upload layout save or lookalike confirmation fails', async () => {
  const lookalikeCsv = [
    'Date,Description,Credit,Debit,Balance',
    `${bankDay},BOOKSHOP SYDNEY,,-25.00,2790.00`,
  ].join('\n');
  await partner.route(
    '**/api/accounts/*/import-settings',
    (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Database busy' }),
      }),
    { times: 1 },
  );
  await partner.getByLabel('Bank file to upload').setInputFiles({
    name: 'ing-lookalike.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(lookalikeCsv),
  });
  const layoutAlert = partner
    .getByRole('alert')
    .filter({ hasText: 'this file’s layout wasn’t remembered' });
  await expect(layoutAlert).toBeVisible();
  // Opaque background so multi-line upload error never paints transparently over scrolled Recent rows
  expect(await layoutAlert.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(
    'rgba(0, 0, 0, 0)',
  );
  await expect(partner.getByText('1 looked like ones you already have, left out.')).toBeVisible();

  await partner.route(
    '**/api/transactions/import/confirm',
    (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Could not add payment' }),
      }),
    { times: 1 },
  );
  await partner.getByRole('button', { name: 'Add them' }).click();
  await expect(
    partner.getByRole('alert').filter({ hasText: 'Could not add payment' }),
  ).toBeVisible();
});

test('Alex stays in Household only after an offline reload, without the combined household', async ({
  baseURL,
}) => {
  // Wait for the person-scoped offline copy to save server-mode and household data
  const offlineCopy = () =>
    partner.evaluate(
      () =>
        new Promise<string | null>((resolve) => {
          const req = indexedDB.open('flybudget-offline', 1);
          req.onupgradeneeded = () => req.result.createObjectStore('kv');
          req.onerror = () => resolve(null);
          req.onsuccess = () => {
            const get = req.result.transaction('kv').objectStore('kv').get('snapshot');
            get.onsuccess = () => resolve(get.result ? JSON.stringify(get.result) : null);
            get.onerror = () => resolve(null);
          };
        }),
    );
  await expect.poll(offlineCopy, { timeout: 10_000 }).toContain('server-mode');
  // The combined household holds Tristan's entries: it never goes into Alex's offline copy
  expect(await offlineCopy()).not.toContain('shared-households');

  // Server unreachable on reload: attempting /budget still stays on /split, waiting to reconnect
  const blockApi = (route: { abort: (reason?: string) => Promise<void> }) =>
    route.abort('connectionrefused');
  await partner.route('**/api/**', blockApi);
  try {
    await partner.goto(`${baseURL}/budget`);
    await expect(partner).toHaveURL(/\/split$/);
    await expect(partner.getByRole('navigation')).toHaveCount(0);
    await expect(partner.getByText(/Reconnect to see who owes whom/)).toBeVisible();
    await expect(partner.getByRole('button', { name: /Dinner/ })).toHaveCount(0);
  } finally {
    await partner.unroute('**/api/**', blockApi);
  }
  await partner.reload();
  await expect(partner.getByRole('button', { name: 'Settings' })).toBeVisible();
});

test('Alex switches to the full app and finds everything in place', async ({ baseURL }) => {
  await partner.getByRole('button', { name: 'Settings' }).click();
  const settings = partner.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: /Payments you didn’t share/ }).click();
  await expect(settings).toContainText('MY GYM');
  await settings.getByRole('button', { name: 'Use the full Allotment' }).click();
  await expect(partner).not.toHaveURL(/\/split$/);
  await expect(partner.getByRole('button', { name: 'Open menu' })).toBeVisible();
  await partner.goto(`${baseURL}/accounts`);
  await expect(partner.getByText('ING', { exact: true }).first()).toBeVisible();
  const accounts = (await (await partner.request.get('/api/accounts')).json()) as {
    id: string;
    name: string;
  }[];
  const ing = accounts.find((a) => a.name === 'ING')!;
  const rows = await (await partner.request.get(`/api/transactions?accountId=${ing.id}`)).json();
  expect(rows).toHaveLength(6);
});
