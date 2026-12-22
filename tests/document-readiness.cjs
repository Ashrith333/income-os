'use strict';
const assert=require('node:assert/strict'),C=require('../www/core');
const png=(w,h)=>{const v=Buffer.alloc(24);Buffer.from([137,80,78,71,13,10,26,10]).copy(v);v.writeUInt32BE(13,8);v.write('IHDR',12);v.writeUInt32BE(w,16);v.writeUInt32BE(h,20);return v;};
assert.deepEqual(C.documentImageHeader(png(800,600)),{width:800,height:600,type:'image/png'});
const jpeg=Buffer.alloc(26);Buffer.from([255,216,255,192,0,17,8,2,88,3,32,3]).copy(jpeg);assert.deepEqual(C.documentImageHeader(jpeg),{width:800,height:600,type:'image/jpeg'});assert.equal(C.documentImageHeader(png(9000,9000)),null);assert.equal(C.documentImageHeader(Buffer.alloc(24)),null);
const pixels=new Uint8Array(4*128*128);
for(let i=0;i<pixels.length;i+=4){const n=(i/4)%2?40:230;pixels[i]=pixels[i+1]=pixels[i+2]=n;pixels[i+3]=255;}
const h=C.documentImageHeader(png(800,600)),q=C.documentQuality(h,pixels,128,128);assert.equal(q.status,'basic-check-passed');assert.equal(q.verified,false);
const dark=new Uint8Array(pixels.length);for(let i=3;i<dark.length;i+=4)dark[i]=255;
assert.match(C.documentQuality(h,dark,128,128).flags.join(' '),/dark/);
assert.match(C.documentQuality(C.documentImageHeader(png(120,100)),pixels,128,128).flags.join(' '),/Small/);
assert.equal(C.documentExpiry('2026-12-21','2026-12-22'),'past');assert.equal(C.documentExpiry('2026-12-22','2026-12-22'),'today');assert.equal(C.documentExpiry('2027-01-01','2026-12-22'),'future');assert.equal(C.documentExpiry('','2026-12-22'),'unknown');assert.equal(C.documentExpiry('2026-99-99','2026-12-22'),'invalid');
console.log('PASS bounded PNG header, unsafe image size reject, brightness/contrast retake hints and self-reported expiry; no verification inferred');
