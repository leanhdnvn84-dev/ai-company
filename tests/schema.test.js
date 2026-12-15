import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

test('additive D1 schema creates V3 tables and preserves a V2 table',()=>{
  const sql=readFileSync(new URL('../migrations/0001_v3.sql',import.meta.url),'utf8');
  const script=`import sqlite3\ndb=sqlite3.connect(':memory:')\ndb.execute('CREATE TABLE old_v2_data (value TEXT)')\ndb.execute(\"INSERT INTO old_v2_data VALUES ('keep')\")\ndb.executescript(${JSON.stringify(sql)})\ndb.executescript(${JSON.stringify(sql)})\nprint(db.execute('SELECT value FROM old_v2_data').fetchone()[0])\nprint(db.execute(\"SELECT count(*) FROM sqlite_master WHERE name LIKE 'v3_%' AND type='table'\").fetchone()[0])`;
  const result=execFileSync('python',['-c',script],{encoding:'utf8'}).trim().split('\n');assert.equal(result[0],'keep');assert.equal(Number(result[1]),9);
});
