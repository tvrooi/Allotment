import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { db, sqlite } from './index.js';
import {
  budgetSettings,
  householdClaimDismissals,
  householdEntryClaims,
  householdGroups,
  transactions,
} from './schema.js';

// Migration 0089 (household simple mode and partner links): additive columns and two tables.
// Runs every migration up to 0088 first, adds rows, then 0089, so existing rows are checked to
// keep their data and take the defaults. Mock data only.

const MIGRATIONS = 'src/db/migrations';

function migrationsUpTo(idx: number): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'allotment-mig-'));
  fs.mkdirSync(path.join(dir, 'meta'));
  const journal = JSON.parse(fs.readFileSync(path.join(MIGRATIONS, 'meta/_journal.json'), 'utf8'));
  journal.entries = journal.entries.filter((e: { idx: number }) => e.idx <= idx);
  fs.writeFileSync(path.join(dir, 'meta/_journal.json'), JSON.stringify(journal));
  for (const e of journal.entries as { tag: string }[]) {
    fs.copyFileSync(path.join(MIGRATIONS, `${e.tag}.sql`), path.join(dir, `${e.tag}.sql`));
  }
  return dir;
}

beforeAll(() => {
  migrate(db, { migrationsFolder: migrationsUpTo(88) });
  sqlite.prepare(`INSERT INTO budget_settings (id, currency) VALUES ('budget', 'AUD')`).run();
  sqlite
    .prepare(`INSERT INTO household_groups (id, name, currency) VALUES ('g-old', 'Old', 'AUD')`)
    .run();
  sqlite
    .prepare(`INSERT INTO accounts (id, name, type) VALUES ('a-old', 'Mock bank', 'checking')`)
    .run();
  sqlite
    .prepare(
      `INSERT INTO transactions (id, account_id, date, amount) VALUES ('t-old', 'a-old', '2026-11-01', -900)`,
    )
    .run();
  migrate(db, { migrationsFolder: MIGRATIONS });
});

describe('migration 0089 on a populated budget', () => {
  it('keeps existing rows and gives them the defaults', () => {
    expect(db.select().from(budgetSettings).get()).toMatchObject({
      currency: 'AUD',
      householdOnly: null,
    });
    expect(
      db.select().from(householdGroups).where(eq(householdGroups.id, 'g-old')).get(),
    ).toMatchObject({ name: 'Old', sortStartDate: null, sortEarlierOffered: 0 });
    expect(db.select().from(transactions).where(eq(transactions.id, 't-old')).get()).toMatchObject({
      amount: -900,
      householdSortDismissed: 0,
    });
  });
});

describe('household_entry_claims', () => {
  const claim = (v: Partial<typeof householdEntryClaims.$inferInsert> = {}) =>
    db
      .insert(householdEntryClaims)
      .values({
        id: 'c1',
        groupId: 'g-old',
        ownerId: 'T',
        ownerEventId: 'e1',
        transactionId: 't-old',
        claimedAt: '2026-11-26T00:00:00.000Z',
        ownerAmount: 900,
        ownerDate: '2026-11-01',
        ...v,
      })
      .run();

  it('claims a payment at most once, and a remote entry at most once', () => {
    claim();
    sqlite
      .prepare(
        `INSERT INTO transactions (id, account_id, date, amount) VALUES ('t-2', 'a-old', '2026-11-02', -900)`,
      )
      .run();
    expect(() => claim({ id: 'c2', ownerEventId: 'e2' })).toThrow();
    expect(() => claim({ id: 'c2', transactionId: 't-2' })).toThrow();
    expect(() => claim({ id: 'c2', ownerEventId: 'e2', transactionId: 't-2' })).not.toThrow();
    db.delete(householdEntryClaims).run();
  });

  it('goes with its payment', () => {
    sqlite
      .prepare(
        `INSERT INTO transactions (id, account_id, date, amount) VALUES ('t-gone', 'a-old', '2026-11-02', -900)`,
      )
      .run();
    claim({ transactionId: 't-gone' });
    db.delete(transactions).where(eq(transactions.id, 't-gone')).run();
    expect(db.select().from(householdEntryClaims).all()).toEqual([]);
  });

  it('refuses a claim with no amount', () => {
    expect(() => claim({ ownerAmount: 0 })).toThrow();
    expect(() => claim({ ownerAmount: -5 })).toThrow();
  });
});

describe('household_claim_dismissals', () => {
  it('keeps one dismissal per remote entry and goes with its household', () => {
    sqlite
      .prepare(`INSERT INTO household_groups (id, name, currency) VALUES ('g-d', 'D', 'AUD')`)
      .run();
    const dismiss = () =>
      db
        .insert(householdClaimDismissals)
        .values({
          groupId: 'g-d',
          ownerId: 'T',
          ownerEventId: 'e1',
          dismissedAt: '2026-11-26T00:00:00.000Z',
        })
        .run();
    dismiss();
    expect(dismiss).toThrow();
    db.delete(householdGroups).where(eq(householdGroups.id, 'g-d')).run();
    expect(db.select().from(householdClaimDismissals).all()).toEqual([]);
  });
});

describe('checks', () => {
  it('refuses flags other than 0 and 1', () => {
    expect(() => sqlite.prepare(`UPDATE budget_settings SET household_only = 2`).run()).toThrow();
    expect(() =>
      sqlite.prepare(`UPDATE household_groups SET sort_earlier_offered = 2`).run(),
    ).toThrow();
    expect(() =>
      sqlite.prepare(`UPDATE transactions SET household_sort_dismissed = 2`).run(),
    ).toThrow();
    expect(() =>
      sqlite.prepare(`UPDATE budget_settings SET household_only = 1`).run(),
    ).not.toThrow();
  });
});
