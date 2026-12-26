/*
 * Database test for the Spendly migrations, using PGlite (PostgreSQL in WASM).
 *
 * This runs every file in supabase/migrations against a real PostgreSQL engine
 * and then acts as several signed-in users to prove that:
 *   - the schema, triggers and constraints work;
 *   - Row Level Security keeps each user's records private;
 *   - transactions, daily/monthly/category budgets and preferences CRUD work.
 *
 * The auth schema is a small stand-in for Supabase Auth: auth.users, auth.uid()
 * and auth.jwt(). It is created here and is not part of the migrations.
 *
 * Run:  npm run db:test
 */

import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { PGlite } from "@electric-sql/pglite"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const migrationsDir = path.join(root, "supabase", "migrations")

let passed = 0
let failed = 0

function ok(condition, label) {
  if (condition) {
    passed += 1
    console.log(`  PASS  ${label}`)
  } else {
    failed += 1
    console.log(`  FAIL  ${label}`)
  }
}

async function section(name, fn) {
  console.log(`\n${name}`)
  try {
    await fn()
  } catch (error) {
    failed += 1
    console.log(`  FAIL  ${name} stopped: ${error.message}`)
  }
}

/** Run a query and expect the database to refuse it. */
async function rejects(fn, pattern) {
  try {
    await fn()
    return { rejected: false, message: "" }
  } catch (error) {
    const message = String(error?.message ?? error)
    return {
      rejected: pattern.test(message),
      message,
    }
  }
}

const db = new PGlite()

// --- Supabase Auth stand-in ---------------------------------------------------
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema auth;

  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    raw_user_meta_data jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
  );

  create function auth.uid()
  returns uuid
  language sql
  stable
  as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
  $$;

  create function auth.jwt()
  returns jsonb
  language sql
  stable
  as $$
    select coalesce(
      nullif(current_setting('request.jwt.claims', true), '')::jsonb,
      '{}'::jsonb
    );
  $$;

  create function auth.role()
  returns text
  language sql
  stable
  as $$
    select nullif(current_setting('request.jwt.claim.role', true), '');
  $$;

  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant execute on function auth.jwt() to anon, authenticated, service_role;
  grant execute on function auth.role() to anon, authenticated, service_role;
`)

// --- Apply every migration in order -------------------------------------------
const files = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort()

await section("Migrations apply in order", async () => {
  for (const file of files) {
    const sql = await readFile(path.join(migrationsDir, file), "utf8")
    await db.exec(sql)
    console.log(`  OK    ${file}`)
  }
  const tables = await db.query(
    `select table_name from information_schema.tables
     where table_schema = 'public' order by table_name`
  )
  const names = tables.rows.map((row) => row.table_name)
  const needed = [
    "profiles",
    "user_preferences",
    "categories",
    "transactions",
    "daily_budgets",
    "monthly_budgets",
    "category_budgets",
    "notifications",
  ]
  for (const name of needed) {
    ok(names.includes(name), `table public.${name} exists`)
  }
})

// --- Helpers ------------------------------------------------------------------
/** Run queries as a signed-in user with RLS active. */
async function asUser(user, fn) {
  await db.exec("begin")
  try {
    await db.exec("set local role authenticated")
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [user.id])
    await db.query("select set_config('request.jwt.claim.role', 'authenticated', true)")
    await db.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: user.id, email: user.email, role: "authenticated" }),
    ])
    const result = await fn()
    await db.exec("commit")
    return result
  } catch (error) {
    await db.exec("rollback")
    throw error
  }
}

/** Run queries as anon (nobody signed in). */
async function asAnon(fn) {
  await db.exec("begin")
  try {
    await db.exec("set local role anon")
    const result = await fn()
    await db.exec("commit")
    return result
  } catch (error) {
    await db.exec("rollback")
    throw error
  }
}

async function queryAs(user, sql, params = []) {
  return asUser(user, () =>
    params.length > 0 ? db.query(sql, params) : db.query(sql)
  )
}

async function signUp(email, fullName) {
  const result = await db.query(
    `insert into auth.users (email, raw_user_meta_data)
     values ($1, $2) returning id, email`,
    [email, JSON.stringify({ full_name: fullName })]
  )
  return result.rows[0]
}

const foodId = "00000000-0000-4000-8000-000000000001"
const travelId = "00000000-0000-4000-8000-000000000003"

// --- Accounts -----------------------------------------------------------------
const alice = await signUp("alice@example.com", "Alice Rao")
const bob = await signUp("bob@example.com", "Bob Iyer")

await section("Sign-up creates a profile and preferences row", async () => {
  const profiles = await db.query("select id, full_name, email from public.profiles order by email")
  ok(profiles.rows.length === 2, "two profiles created by trigger")
  ok(profiles.rows[0].full_name === "Alice Rao", "Alice's name comes from sign-up metadata")

  const prefs = await db.query("select user_id, currency from public.user_preferences")
  ok(prefs.rows.length === 2, "two preferences rows created by trigger")
  ok(prefs.rows.every((row) => row.currency === "INR"), "default currency is INR")
})

// --- Transactions, income, expenses, budgets (Alice) --------------------------
let aliceExpenseId
let aliceIncomeId

await section("Alice: create transactions (expense and income)", async () => {
  const expense = await queryAs(
    alice,
    `insert into public.transactions (title, amount, type, category_id, date, method, description)
     values ('Swiggy', 42050, 'expense', $1, '2026-12-21', 'upi', 'Dinner')
     returning id, user_id, amount, type`,
    [foodId]
  )
  aliceExpenseId = expense.rows[0].id
  ok(expense.rows[0].user_id === alice.id, "user_id defaults to the signed-in user")
  ok(Number(expense.rows[0].amount) === 42050, "expense amount stored in minor units")

  const income = await queryAs(
    alice,
    `insert into public.transactions (title, amount, type, category_id, date, method)
     values ('Salary', 8500000, 'income', $1, '2026-12-01', 'bank_transfer')
     returning id`,
    [foodId]
  )
  aliceIncomeId = income.rows[0].id
  ok(Boolean(income.rows[0].id), "income row created")

  const totals = await queryAs(
    alice,
    `select
       coalesce(sum(amount) filter (where type = 'income'), 0)::bigint as income,
       coalesce(sum(amount) filter (where type = 'expense'), 0)::bigint as expenses
     from public.transactions
     where user_id = $1`,
    [alice.id]
  )
  ok(Number(totals.rows[0].income) === 8500000, "total income = 85,000.00")
  ok(Number(totals.rows[0].expenses) === 42050, "total expenses = 420.50")
})

await section("Alice: edit and delete a transaction", async () => {
  const updated = await queryAs(
    alice,
    `update public.transactions set amount = 50000, title = 'Swiggy order'
     where id = $1 and user_id = $2
     returning amount, title`,
    [aliceExpenseId, alice.id]
  )
  ok(updated.rows.length === 1 && Number(updated.rows[0].amount) === 50000, "edit changes the amount")

  const deleted = await queryAs(
    alice,
    `delete from public.transactions where id = $1 and user_id = $2 returning id`,
    [aliceIncomeId, alice.id]
  )
  ok(deleted.rows.length === 1, "delete removes the row")

  const left = await queryAs(alice, "select count(*)::int as n from public.transactions")
  ok(left.rows[0].n === 1, "only one transaction is left")
})

await section("Alice: daily, monthly and category budgets", async () => {
  const daily = await queryAs(
    alice,
    `insert into public.daily_budgets (budget_date, amount)
     values ('2026-12-21', 70000)
     on conflict (user_id, budget_date) do update set amount = excluded.amount
     returning amount`,
    []
  )
  ok(Number(daily.rows[0].amount) === 70000, "daily budget saved")

  // Second save for the same day updates the same row (upsert on user_id, budget_date).
  const daily2 = await queryAs(
    alice,
    `insert into public.daily_budgets (budget_date, amount)
     values ('2026-12-21', 80000)
     on conflict (user_id, budget_date) do update set amount = excluded.amount
     returning amount`,
    []
  )
  const dailyCount = await queryAs(alice, "select count(*)::int as n from public.daily_budgets")
  ok(Number(daily2.rows[0].amount) === 80000 && dailyCount.rows[0].n === 1, "daily upsert updates in place")

  const monthly = await queryAs(
    alice,
    `insert into public.monthly_budgets (month, amount)
     values ('2026-12-01', 3000000)
     on conflict (user_id, month) do update set amount = excluded.amount
     returning amount, month::text as month`,
    []
  )
  ok(Number(monthly.rows[0].amount) === 3000000 && monthly.rows[0].month === "2026-12-01", "monthly budget saved")

  const badMonth = await rejects(
    () =>
      queryAs(
        alice,
        "insert into public.monthly_budgets (month, amount) values ('2026-12-15', 100000)"
      ),
    /month/i
  )
  ok(badMonth.rejected, "monthly budget rejects a month that is not the 1st")

  const category = await queryAs(
    alice,
    `insert into public.category_budgets (category_id, month, amount)
     values ($1, '2026-12-01', 250000)
     on conflict (user_id, category_id, month) do update set amount = excluded.amount
     returning amount`,
    [foodId]
  )
  ok(Number(category.rows[0].amount) === 250000, "category budget saved")

  // Category utilization: Food spending / Food limit.
  const spent = await queryAs(
    alice,
    `select coalesce(sum(t.amount), 0)::bigint as spent
     from public.transactions t
     where t.user_id = $1 and t.type = 'expense' and t.category_id = $2
       and t.date >= '2026-12-01' and t.date < '2027-01-01'`,
    [alice.id, foodId]
  )
  ok(Number(spent.rows[0].spent) === 50000, "category spending total = 500.00")

  const removed = await queryAs(
    alice,
    "delete from public.category_budgets where category_id = $1 and month = '2026-12-01' returning id",
    [foodId]
  )
  ok(removed.rows.length === 1, "category budget removed")
})

await section("Alice: preferences", async () => {
  const updated = await queryAs(
    alice,
    `update public.user_preferences
     set currency = 'USD', notify_budget_warnings = false
     where user_id = $1
     returning currency, notify_budget_warnings, notify_weekly_summary`,
    [alice.id]
  )
  ok(updated.rows[0].currency === "USD", "currency updated")
  ok(updated.rows[0].notify_budget_warnings === false, "budget warning switch updated")
  ok(updated.rows[0].notify_weekly_summary === true, "other switches stay unchanged")

  const profile = await queryAs(alice, "select currency from public.profiles where id = $1", [alice.id])
  ok(profile.rows[0].currency === "USD", "profiles.currency follows the preference")
})

// --- Bob: own data works ------------------------------------------------------
await section("Bob: own transactions and budgets work", async () => {
  const expense = await queryAs(
    bob,
    `insert into public.transactions (title, amount, type, category_id, date, method)
     values ('Metro', 2000, 'expense', $1, '2026-12-21', 'upi')
     returning id`,
    [travelId]
  )
  ok(Boolean(expense.rows[0].id), "Bob adds his own expense")

  const daily = await queryAs(
    bob,
    "insert into public.daily_budgets (budget_date, amount) values ('2026-12-21', 50000) returning id"
  )
  ok(Boolean(daily.rows[0].id), "Bob saves his own daily budget")

  const monthly = await queryAs(
    bob,
    "insert into public.monthly_budgets (month, amount) values ('2026-12-01', 2000000) returning id"
  )
  ok(Boolean(monthly.rows[0].id), "Bob saves his own monthly budget")

  const cat = await queryAs(
    bob,
    "insert into public.category_budgets (category_id, month, amount) values ($1, '2026-12-01', 100000) returning id",
    [travelId]
  )
  ok(Boolean(cat.rows[0].id), "Bob saves his own category budget")

  const prefs = await queryAs(
    bob,
    "update public.user_preferences set currency = 'EUR' where user_id = $1 returning currency",
    [bob.id]
  )
  ok(prefs.rows[0].currency === "EUR", "Bob updates his own preferences")
})

// --- Isolation: nobody sees or touches the other user's records ----------------
await section("RLS: Bob cannot see Alice's records", async () => {
  const tx = await queryAs(bob, "select id from public.transactions")
  ok(tx.rows.length === 1, "Bob sees only his 1 transaction (Alice has 1)")

  const ownOnly = await queryAs(bob, "select id from public.transactions where user_id = $1", [alice.id])
  ok(ownOnly.rows.length === 0, "filtering by Alice's user_id returns nothing for Bob")

  const daily = await queryAs(bob, "select amount from public.daily_budgets")
  ok(daily.rows.length === 1 && Number(daily.rows[0].amount) === 50000, "Bob sees only his daily budget")

  const monthly = await queryAs(bob, "select amount from public.monthly_budgets")
  ok(monthly.rows.length === 1 && Number(monthly.rows[0].amount) === 2000000, "Bob sees only his monthly budget")

  const cat = await queryAs(bob, "select amount from public.category_budgets")
  ok(cat.rows.length === 1 && Number(cat.rows[0].amount) === 100000, "Bob sees only his category budget")

  const prefs = await queryAs(bob, "select user_id, currency from public.user_preferences")
  ok(prefs.rows.length === 1 && prefs.rows[0].user_id === bob.id, "Bob sees only his preferences")

  const alicePrefs = await queryAs(bob, "select currency from public.user_preferences where user_id = $1", [alice.id])
  ok(alicePrefs.rows.length === 0, "Bob cannot read Alice's preferences")
})

await section("RLS: Bob cannot add or change records for Alice", async () => {
  const insertForAlice = await rejects(
    () =>
      queryAs(
        bob,
        `insert into public.transactions (user_id, title, amount, type, date)
         values ($1, 'Fake expense', 100, 'expense', '2026-12-21')`,
        [alice.id]
      ),
    /row-level security/i
  )
  ok(insertForAlice.rejected, "insert with Alice's user_id is blocked")

  const updatePrefs = await queryAs(
    bob,
    "update public.user_preferences set currency = 'GBP' where user_id = $1 returning user_id",
    [alice.id]
  )
  ok(updatePrefs.rows.length === 0, "update of Alice's preferences changes 0 rows")

  const updateDaily = await queryAs(
    bob,
    "update public.daily_budgets set amount = 1 where user_id = $1 returning id",
    [alice.id]
  )
  ok(updateDaily.rows.length === 0, "update of Alice's daily budget changes 0 rows")

  const updateTx = await queryAs(
    bob,
    "update public.transactions set amount = 1 where user_id = $1 returning id",
    [alice.id]
  )
  ok(updateTx.rows.length === 0, "update of Alice's transaction changes 0 rows")

  const deleteTx = await queryAs(
    bob,
    "delete from public.transactions where user_id = $1 returning id",
    [alice.id]
  )
  ok(deleteTx.rows.length === 0, "delete of Alice's transaction removes 0 rows")

  const moveTx = await queryAs(
    bob,
    "update public.transactions set user_id = $1 where id = $2 returning id",
    [alice.id, (
      await queryAs(bob, "select id from public.transactions limit 1")
    ).rows[0].id]
  ).catch((error) => ({ rows: [], error }))
  ok(moveTx.rows.length === 0, "Bob cannot move his transaction to Alice")

  const insertPrefsForAlice = await rejects(
    () =>
      queryAs(bob, "insert into public.user_preferences (user_id, currency) values ($1, 'USD')", [
        alice.id,
      ]),
    /row-level security|duplicate key/i
  )
  ok(insertPrefsForAlice.rejected, "insert of preferences for Alice is blocked")
})

await section("RLS: Alice's data is unchanged after Bob's attempts", async () => {
  const tx = await queryAs(alice, "select amount, user_id from public.transactions")
  ok(
    tx.rows.length === 1 && Number(tx.rows[0].amount) === 50000 && tx.rows[0].user_id === alice.id,
    "Alice still has her single expense of 500.00"
  )

  const prefs = await queryAs(alice, "select currency from public.user_preferences")
  ok(prefs.rows[0].currency === "USD", "Alice's currency is still USD")

  const daily = await queryAs(alice, "select amount from public.daily_budgets")
  ok(Number(daily.rows[0].amount) === 80000, "Alice's daily budget is still 800.00")
})

await section("Alice cannot use Bob's custom category or read his records", async () => {
  const custom = await queryAs(
    bob,
    "insert into public.categories (user_id, name, icon, color) values ($1, 'Pets', 'tag', '#22C55E') returning id",
    [bob.id]
  )
  const bobCategoryId = custom.rows[0].id
  ok(Boolean(bobCategoryId), "Bob adds a private category")

  const seeCategory = await queryAs(alice, "select id from public.categories where id = $1", [bobCategoryId])
  ok(seeCategory.rows.length === 0, "Alice cannot see Bob's private category")

  const useCategory = await rejects(
    () =>
      queryAs(
        alice,
        `insert into public.transactions (title, amount, type, category_id, date)
         values ('Vet', 10000, 'expense', $1, '2026-12-21')`,
        [bobCategoryId]
      ),
    /row-level security/i
  )
  ok(useCategory.rejected, "Alice cannot file a transaction under Bob's category")

  const builtIn = await queryAs(alice, "select count(*)::int as n from public.categories where user_id is null")
  ok(builtIn.rows[0].n === 10, "built-in categories stay visible to every signed-in user")
})

await section("Signed-out visitors have no table access", async () => {
  for (const table of [
    "transactions",
    "daily_budgets",
    "monthly_budgets",
    "category_budgets",
    "user_preferences",
    "profiles",
  ]) {
    const denied = await rejects(
      () => asAnon(() => db.query(`select * from public.${table} limit 1`)),
      /permission denied/i
    )
    ok(denied.rejected, `anon cannot read public.${table}`)
  }
})

await section("Constraints and validation", async () => {
  const zeroAmount = await rejects(
    () =>
      queryAs(
        alice,
        "insert into public.transactions (title, amount, type, date) values ('Zero', 0, 'expense', '2026-12-21')"
      ),
    /check constraint/i
  )
  ok(zeroAmount.rejected, "transaction amount must be more than zero")

  const badType = await rejects(
    () =>
      queryAs(
        alice,
        "insert into public.transactions (title, amount, type, date) values ('Bad', 100, 'transfer', '2026-12-21')"
      ),
    /invalid input value for enum/i
  )
  ok(badType.rejected, "transaction type must be income or expense")

  const badCurrency = await rejects(
    () =>
      queryAs(alice, "update public.user_preferences set currency = 'XYZ' where user_id = $1", [
        alice.id,
      ]),
    /check constraint/i
  )
  ok(badCurrency.rejected, "currency must be one of the allowed codes")

  const longTitle = await rejects(
    () =>
      queryAs(
        alice,
        "insert into public.transactions (title, amount, type, date) values ($1, 100, 'expense', '2026-12-21')",
        ["x".repeat(81)]
      ),
    /check constraint/i
  )
  ok(longTitle.rejected, "title is limited to 80 characters")
})

const charlie = await signUp("charlie@example.com", "Charlie Nair")

// --- Smart Split: groups, shared expenses, settlements, notifications ----------
await section("Smart Split: group membership and invitations", async () => {
  const group = await queryAs(alice, "select public.create_split_group('Trip', 'Goa trip') as id")
  const groupId = group.rows[0].id
  ok(Boolean(groupId), "Alice creates a group")

  const bobBefore = await queryAs(bob, "select * from public.split_groups where id = $1", [groupId])
  ok(bobBefore.rows.length === 0, "Bob cannot see a group before joining")

  const invite = await queryAs(
    alice,
    "insert into public.group_invitations (group_id, invited_email) values ($1, 'bob@example.com') returning token",
    [groupId]
  )
  const token = invite.rows[0].token

  const wrongEmail = await rejects(
    () => queryAs(charlie, "select public.accept_group_invitation($1) as gid", [token]),
    /different email/i
  )
  ok(wrongEmail.rejected, "Charlie cannot accept Bob's invitation")

  const joined = await queryAs(bob, "select public.accept_group_invitation($1) as gid", [token])
  ok(joined.rows[0].gid === groupId, "Bob accepts the invitation and joins the group")

  const bobAfter = await queryAs(bob, "select id from public.split_groups where id = $1", [groupId])
  ok(bobAfter.rows.length === 1, "Bob can see the group after joining")

  const charlieRead = await queryAs(charlie, "select * from public.shared_expenses where group_id = $1", [groupId])
  ok(charlieRead.rows.length === 0, "Charlie cannot see group expenses")

  globalThis.__groupId = groupId
})

const groupId = globalThis.__groupId

await section("Smart Split: shared expense validation", async () => {
  const created = await queryAs(
    alice,
    `select public.create_shared_expense($1, 'Dinner', 'Beach shack', 1000, 'INR', $2, 'equal'::public.split_type, '2026-12-21'::date, null, $3::jsonb) as id`,
    [groupId, alice.id, JSON.stringify([{ user_id: alice.id, amount_owed: 500 }, { user_id: bob.id, amount_owed: 500 }])]
  )
  ok(Boolean(created.rows[0].id), "valid shared expense is created")

  const parts = await queryAs(alice, "select amount_owed from public.expense_participants where expense_id = $1 order by amount_owed", [created.rows[0].id])
  ok(parts.rows.length === 2 && Number(parts.rows[0].amount_owed) === 500, "participant shares are stored")

  const badSum = await rejects(
    () =>
      queryAs(
        alice,
        `select public.create_shared_expense($1, 'Bad', '', 1000, 'INR', $2, 'exact'::public.split_type, '2026-12-21'::date, null, $3::jsonb) as id`,
        [groupId, alice.id, JSON.stringify([{ user_id: alice.id, amount_owed: 400 }, { user_id: bob.id, amount_owed: 500 }])]
      ),
    /add up to the expense amount/i
  )
  ok(badSum.rejected, "shares that do not add up to the bill are rejected")

  const negative = await rejects(
    () =>
      queryAs(
        alice,
        `select public.create_shared_expense($1, 'Bad', '', 1000, 'INR', $2, 'exact'::public.split_type, '2026-12-21'::date, null, $3::jsonb) as id`,
        [groupId, alice.id, JSON.stringify([{ user_id: alice.id, amount_owed: 1500 }, { user_id: bob.id, amount_owed: -500 }])]
      ),
    /cannot be negative/i
  )
  ok(negative.rejected, "negative participant amounts are rejected")

  const outsider = await rejects(
    () =>
      queryAs(
        alice,
        `select public.create_shared_expense($1, 'Bad', '', 1000, 'INR', $2, 'equal'::public.split_type, '2026-12-21'::date, null, $3::jsonb) as id`,
        [groupId, alice.id, JSON.stringify([{ user_id: charlie.id, amount_owed: 1000 }])]
      ),
    /not a group member/i
  )
  ok(outsider.rejected, "a non-member cannot be a participant")

  const bobAdd = await rejects(
    () =>
      queryAs(
        charlie,
        `select public.create_shared_expense($1, 'Bad', '', 1000, 'INR', $2, 'equal'::public.split_type, '2026-12-21'::date, null, $3::jsonb) as id`,
        [groupId, charlie.id, JSON.stringify([{ user_id: charlie.id, amount_owed: 1000 }])]
      ),
    /not a member of this group/i
  )
  ok(bobAdd.rejected, "a non-member cannot add an expense")
})

await section("Smart Split: settlement confirmation and cancellation", async () => {
  const pending = await queryAs(
    alice,
    `insert into public.settlements (group_id, from_user, to_user, amount, status)
     values ($1, $2, $3, 500, 'pending') returning id`,
    [groupId, alice.id, bob.id]
  )
  const sid = pending.rows[0].id

  const payerConfirm = await rejects(
    () =>
      queryAs(
        alice,
        "update public.settlements set status = 'completed' where id = $1 returning id",
        [sid]
      ),
    /row-level security/i
  )
  ok(payerConfirm.rejected, "payer cannot confirm their own payment")

  const still = await queryAs(alice, "select status from public.settlements where id = $1", [sid])
  ok(still.rows[0].status === "pending", "settlement stays pending after payer attempt")

  const charlieUpdate = await queryAs(
    charlie,
    "update public.settlements set status = 'completed' where id = $1 returning id",
    [sid]
  )
  ok(charlieUpdate.rows.length === 0, "outsider cannot update the settlement")

  const receiverConfirm = await queryAs(
    bob,
    "update public.settlements set status = 'completed', confirmed_by = $2 where id = $1 returning id",
    [sid, bob.id]
  )
  ok(receiverConfirm.rows.length === 1, "receiver can confirm a pending payment")

  const cancelAfter = await queryAs(
    alice,
    "update public.settlements set status = 'cancelled' where id = $1 returning id",
    [sid]
  )
  ok(cancelAfter.rows.length === 0, "a completed payment cannot be cancelled by the payer")

  const pending2 = await queryAs(
    alice,
    `insert into public.settlements (group_id, from_user, to_user, amount, status)
     values ($1, $2, $3, 500, 'pending') returning id`,
    [groupId, alice.id, bob.id]
  )
  const sid2 = pending2.rows[0].id
  const payerCancel = await queryAs(
    alice,
    "update public.settlements set status = 'cancelled' where id = $1 returning id",
    [sid2]
  )
  ok(payerCancel.rows.length === 1, "payer can cancel their own pending payment")

  const bobRejectCancelled = await queryAs(
    bob,
    "update public.settlements set status = 'rejected' where id = $1 returning id",
    [sid2]
  )
  ok(bobRejectCancelled.rows.length === 0, "a cancelled payment cannot be changed again")
})

await section("Notifications: only self or group members", async () => {
  const toGroup = await queryAs(
    alice,
    "select public.create_notification($1, 'settlement_request'::public.notification_type, 'Request', '', '{}'::jsonb) as id",
    [bob.id]
  )
  ok(Boolean(toGroup.rows[0].id), "a member can notify a group member")

  const toSelf = await queryAs(
    alice,
    "select public.create_notification($1, 'budget_daily'::public.notification_type, 'Budget', '', '{}'::jsonb) as id",
    [alice.id]
  )
  ok(Boolean(toSelf.rows[0].id), "a user can notify themselves")

  const toOutsider = await rejects(
    () =>
      queryAs(
        alice,
        "select public.create_notification($1, 'system'::public.notification_type, 'Spam', '', '{}'::jsonb) as id",
        [charlie.id]
      ),
    /only notify yourself or members of your groups/i
  )
  ok(toOutsider.rejected, "a user cannot notify someone outside their groups")
})

await section("Notifications: private read, update and delete", async () => {
  const created = await queryAs(
    alice,
    `select public.create_notification($1, 'budget_daily'::public.notification_type, 'Daily budget', 'Body', '{"tier":"over"}'::jsonb) as id`,
    [alice.id]
  )
  const nid = created.rows[0].id
  ok(Boolean(nid), "a user can create a notification for themselves")

  const ownRead = await queryAs(alice, "select id from public.notifications where id = $1", [nid])
  ok(ownRead.rows.length === 1, "a user can read their own notification")

  const bobRead = await queryAs(bob, "select id from public.notifications where id = $1", [nid])
  ok(bobRead.rows.length === 0, "another user cannot read the notification")

  const bobUpdate = await queryAs(
    bob,
    "update public.notifications set read_at = now() where id = $1 returning id",
    [nid]
  )
  ok(bobUpdate.rows.length === 0, "another user cannot mark the notification as read")

  const bobDelete = await queryAs(bob, "delete from public.notifications where id = $1 returning id", [nid])
  ok(bobDelete.rows.length === 0, "another user cannot delete the notification")

  const ownReadMark = await queryAs(
    alice,
    "update public.notifications set read_at = now() where id = $1 returning id",
    [nid]
  )
  ok(ownReadMark.rows.length === 1, "a user can mark their own notification as read")

  const ownDelete = await queryAs(alice, "delete from public.notifications where id = $1 returning id", [nid])
  ok(ownDelete.rows.length === 1, "a user can delete their own notification")

  const directInsert = await rejects(
    () =>
      queryAs(
        alice,
        "insert into public.notifications (user_id, type, title) values ($1, 'system', 'Direct') returning id",
        [alice.id]
      ),
    /row-level security/i
  )
  ok(directInsert.rejected, "the browser cannot insert a notification directly")

  const types = [
    "budget_warning",
    "group_invitation",
    "expense_added",
    "settlement",
    "system",
    "budget_daily",
    "budget_monthly",
    "budget_category",
    "group_member_joined",
    "settlement_request",
    "settlement_confirmed",
  ]
  const badTypes = []
  for (const type of types) {
    try {
      await queryAs(
        alice,
        "select public.create_notification($1, $2::public.notification_type, 'Type check', '', '{}'::jsonb) as id",
        [alice.id, type]
      )
    } catch {
      badTypes.push(type)
    }
  }
  ok(badTypes.length === 0, `every app notification type is accepted${badTypes.length ? ` (missing: ${badTypes.join(", ")})` : ""}`)
})

await section("Notifications: group delivery follows each member's switch", async () => {
  const off = await queryAs(
    bob,
    "update public.user_preferences set notify_group_activity = false where user_id = $1 returning user_id",
    [bob.id]
  )
  ok(off.rows.length === 1, "Bob turns off shared activity alerts")

  const none = await queryAs(
    alice,
    "select public.notify_group_members($1, 'expense_added'::public.notification_type, 'New expense', 'Dinner', '{}'::jsonb) as sent",
    [groupId]
  )
  ok(Number(none.rows[0].sent) === 0, "no alert is sent to a member who turned the switch off")

  await queryAs(
    bob,
    "update public.user_preferences set notify_group_activity = true where user_id = $1",
    [bob.id]
  )
  const sent = await queryAs(
    alice,
    "select public.notify_group_members($1, 'expense_added'::public.notification_type, 'New expense', 'Dinner', '{}'::jsonb) as sent",
    [groupId]
  )
  ok(Number(sent.rows[0].sent) === 1, "the other member gets the group notification")

  const bobLatest = await queryAs(
    bob,
    "select title, data from public.notifications where user_id = $1 order by created_at desc limit 1",
    [bob.id]
  )
  ok(bobLatest.rows[0]?.title === "New expense", "the member sees the group notification")
  ok(bobLatest.rows[0]?.data?.group_id === groupId, "the notification keeps the group id")

  const aliceOwn = await queryAs(
    alice,
    "select count(*)::int as n from public.notifications where user_id = $1 and title = 'New expense'",
    [alice.id]
  )
  ok(Number(aliceOwn.rows[0].n) === 0, "the sender gets no alert about their own action")

  const outsider = await rejects(
    () =>
      queryAs(
        charlie,
        "select public.notify_group_members($1, 'expense_added'::public.notification_type, 'Spam', 'Hi', '{}'::jsonb) as sent",
        [groupId]
      ),
    /not a member of this group/i
  )
  ok(outsider.rejected, "a non-member cannot send group notifications")
})

await section("Push tokens: each user sees and changes only their own devices", async () => {
  const inserted = await queryAs(
    alice,
    "insert into public.device_push_tokens (user_id, expo_token, platform, device_name) values ($1, 'ExponentPushToken[alice-phone]', 'android', 'Pixel') returning id, enabled",
    [alice.id]
  )
  ok(inserted.rows.length === 1 && inserted.rows[0].enabled === true, "a user can register their own device token")

  const own = await queryAs(
    alice,
    "select count(*)::int as n from public.device_push_tokens where user_id = $1",
    [alice.id]
  )
  ok(Number(own.rows[0].n) === 1, "the owner can read the token")

  const hidden = await queryAs(
    bob,
    "select count(*)::int as n from public.device_push_tokens where user_id = $1",
    [alice.id]
  )
  ok(Number(hidden.rows[0].n) === 0, "another user cannot read the token")

  const stolen = await queryAs(
    bob,
    "update public.device_push_tokens set enabled = false where user_id = $1 returning id",
    [alice.id]
  )
  ok(stolen.rows.length === 0, "another user cannot change the token")

  const forged = await rejects(
    () =>
      queryAs(
        bob,
        "insert into public.device_push_tokens (user_id, expo_token, platform) values ($1, 'ExponentPushToken[bob-forged]', 'ios') returning id",
        [alice.id]
      ),
    /row-level security|violates/i
  )
  ok(forged.rejected, "a user cannot register a token for another user")

  const sameToken = await rejects(
    () =>
      queryAs(
        bob,
        "insert into public.device_push_tokens (user_id, expo_token, platform) values ($1, 'ExponentPushToken[alice-phone]', 'android') returning id",
        [bob.id]
      ),
    /duplicate key|unique/i
  )
  ok(sameToken.rejected, "the same device token cannot belong to two users")

  const disabled = await queryAs(
    alice,
    "update public.device_push_tokens set enabled = false where expo_token = 'ExponentPushToken[alice-phone]' returning enabled",
    []
  )
  ok(disabled.rows[0]?.enabled === false, "the owner can turn alerts off for a device")
})

await db.close()

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
