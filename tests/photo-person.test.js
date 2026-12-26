import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PHOTO_ROOMS,photosFor} from '../src/photo-person.js';import {STAFF_PHOTOS} from '../src/staff-photos.js';
import {departments,sharedSpaces} from '../src/model.js';
test('every room has staff photos and every cut-out picture exists',()=>{
  for(const s of [...departments,...sharedSpaces])assert.ok(photosFor(s.id).length,s.id);
  for(const n in STAFF_PHOTOS)assert.ok(fs.existsSync(new URL(`../public/staff/${n}-cut.webp`,import.meta.url)),`${n}-cut.webp`);
});
test('photos follow the stated gender and never repeat a face in one room',()=>{
  for(const room in PHOTO_ROOMS)for(const g of [[true,true],[false,false],[false,true],[undefined,true],[true]]){
    const shown=photosFor(room,g);
    assert.equal(new Set(shown).size,shown.length,room);
    shown.forEach((n,k)=>{if(g[k]!=null)assert.equal(STAFF_PHOTOS[n],g[k]?'w':'m',`${room} ${g}`)});
  }
});
