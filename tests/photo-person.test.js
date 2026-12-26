import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PHOTO_ROOMS,photoFor} from '../src/photo-person.js';
test('every photo room has a man and a woman, each with a cut-out picture',()=>{
  for(const [room,ids] of Object.entries(PHOTO_ROOMS)){
    assert.ok(photoFor(room,true)&&photoFor(room,false),room);
    for(const n of ids)assert.ok(fs.existsSync(new URL(`../public/staff/${n}-cut.webp`,import.meta.url)),`${n}-cut.webp`);
  }
});
