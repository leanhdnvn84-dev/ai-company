// Studio-style portraits of fictional staff. Files: /staff/<n>.webp (full body) and /staff/<n>-face.webp.
// w = woman, m = man; departments list the people who model their uniform.
export const STAFF_PHOTOS={1:'w',2:'m',3:'w',4:'m',5:'w',6:'m',7:'w',8:'m',9:'w',10:'m',11:'w',12:'m',13:'w',14:'m'};
export const DEPT_PHOTOS={d1:[3,4],d2:[11],d3:[8],d4:[6],d5:[1,2],d6:[7],d7:[5],d8:[12],d9:[13],d10:[9],d11:[10],d12:[14]};
export const bodyPhoto=n=>`/staff/${n}.webp`;
export const facePhoto=n=>`/staff/${n}-face.webp`;
// The same employee id always gets the same face of the stated gender.
// Caps and headsets belong to one department, so others never get those photos.
export const DEPT_ONLY=[1,2,5,14];
export function employeeFace(id,gender,department){
  const pool=Object.keys(STAFF_PHOTOS).filter(n=>STAFF_PHOTOS[n]===(gender==='male'?'m':'w')&&(!DEPT_ONLY.includes(+n)||DEPT_PHOTOS[department]?.includes(+n)));
  return facePhoto(pool[[...String(id)].reduce((h,c)=>h*31+c.charCodeAt(0)>>>0,7)%pool.length]);
}
