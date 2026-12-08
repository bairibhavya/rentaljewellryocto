import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
test("database enforces grouped enquiries, conflicts, owner access and settled cleanup", async () => {
  const pg = new PGlite({ extensions: { btree_gist } });
  const owner = crypto.randomUUID(),
    ref = crypto.randomUUID();
  try {
    await pg.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.owner',true),'')::uuid$$;`,
    );
    await pg.exec(
      await readFile(new URL("../supabase.sql", import.meta.url), "utf8"),
    );
    await pg.exec(
      `insert into auth.users values('${owner}');insert into rental_owners values('${owner}');set role anon;`,
    );
    assert.equal(
      (
        await pg.query(
          "select * from shop_catalogue(current_date,current_date)",
        )
      ).rows.length,
      24,
    );
    const send = (id, items, walk = false) =>
      pg.query(
        "select * from shop_order($1,current_date+2,current_date+4,'Demo','9876543210',$2,$3)",
        [items, walk, id],
      );
    const lines = (await send(ref, ["VAI-001", "VAI-004"])).rows;
    assert.equal(lines.length, 2);
    assert.ok(lines.every(line => line.deposit === 0));
    await assert.rejects(pg.query("insert into testimonials(name, quote) values('Guest', 'Quote')"));
    assert.equal(
      lines.reduce((s, r) => s + r.rent, 0),
      6750,
    );
    assert.equal((await send(ref, ["VAI-001", "VAI-004"])).rows.length, 2);
    await assert.rejects(send(crypto.randomUUID(), ["VAI-001"], true));
    await assert.rejects(pg.query("select shop_action($1,'confirmed')", [ref]));
    await pg.exec(
      `reset role;update jewellery set parts=array['VAI-004'] where id='VAI-005';set test.owner='${owner}';set role authenticated;`,
    );
    const review = (await pg.query(
      "insert into testimonials(name, quote) values('Demo', 'Original') returning id",
    )).rows[0];
    await pg.query("update testimonials set quote='Edited' where id=$1", [review.id]);
    await pg.exec("reset role;set role anon;");
    assert.equal((await pg.query("select quote from testimonials")).rows[0].quote, "Edited");
    await pg.exec("reset role;set test.owner='';set role authenticated;");
    assert.equal((await pg.query("delete from testimonials returning id")).rows.length, 0);
    await assert.rejects(pg.query("insert into testimonials(name, quote) values('Other', 'Quote')"));
    await pg.exec(`reset role;set test.owner='${owner}';set role authenticated;`);
    await pg.query("delete from testimonials where id=$1", [review.id]);
    assert.equal((await pg.query("select * from testimonials")).rows.length, 0);
    await pg.query("select shop_action($1,'confirmed')", [ref]);
    await assert.rejects(send(crypto.randomUUID(), ["VAI-006", "VAI-005"]));
    const blocked = (
      await pg.query(
        "select j from shop_catalogue(current_date+4,current_date+4) j where j->>'id'='VAI-005'",
      )
    ).rows[0].j;
    assert.equal(blocked.availability, "Booked");
    assert.equal(blocked.ranges.length, 1);
    await pg.query("select shop_action($1,'cancelled')", [ref]);
    const past = "2001-01";
    await pg.exec(
      "reset role;update rentals set start='2001-01-01',\"end\"='2001-01-03';set role authenticated;",
    );
    await pg.exec("reset role;");
    await pg.query("update rentals set deposit=100 where id=$1", [lines[0].id]);
    await pg.exec(await readFile(new URL("../upgrade-v4.sql", import.meta.url), "utf8"));
    await pg.exec("set role authenticated;");
    const clean = (ids) => pg.query("select shop_cleanup($1,$2)", [past, ids]);
    await assert.rejects(clean([lines[0].id]));
    await pg.query("select shop_finances($1,0,100)", [lines[0].id]);
    await assert.rejects(clean(lines.map((r) => r.id)));
    await pg.query("select shop_finances($1,0,0)", [lines[0].id]);
    await clean(lines.map((r) => r.id));
    assert.equal((await pg.query("select * from rentals")).rows.length, 0);
  } finally {
    await pg.close();
  }
});
