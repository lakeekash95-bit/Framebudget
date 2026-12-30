import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults, estimate, compare, validate} from './core.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
test('exact single worker scenario',()=>{
 const r=estimate({...defaults,duration:20,clip:10,retryPct:0,parallel:1,secondsPerClip:60,modelGB:36,downloadMbps:800,overheadPct:0,startupMinutes:2,hourly:2,storageHourly:.1,bandwidthPerTB:10,idleDays:1});
 assert.equal(r.clips,2); assert.equal(r.attempts,2); assert.equal(r.renderSeconds,120); assert.equal(r.downloadSeconds,360);
 near(r.coldCompute,1/3); near(r.coldStorage,1/60); near(r.downloadCost,.36);near(r.idleStorage,2.4);near(r.coldTotal,.71); near(r.breakEvenHours,5.7);
});
test('partial clips and retries round upwards',()=>{const r=estimate({...defaults,duration:25,clip:10,retryPct:20});assert.equal(r.clips,3);assert.equal(r.attempts,4)});
test('parallel workers reduce time, not total rental necessarily',()=>{const a=estimate({...defaults,duration:40,retryPct:0,parallel:1}), b=estimate({...defaults,duration:40,retryPct:0,parallel:2});assert.equal(b.renderSeconds,a.renderSeconds/2);assert.equal(b.active,2);assert.ok(b.coldTotal>a.coldTotal)});
test('workers capped by number of attempts',()=>assert.equal(estimate({...defaults,duration:1,retryPct:0,parallel:5}).active,1));
test('zero idle cost',()=>assert.equal(estimate({...defaults,storageHourly:0}).breakEvenHours,null));
test('zero model size and transfer fee supported',()=>{const r=estimate({...defaults,modelGB:0,bandwidthPerTB:0});assert.equal(r.downloadSeconds,0);assert.equal(r.downloadCost,0)});
test('invalid input rejected',()=>{for(const change of [{clip:0},{hourly:-1},{parallel:1.5},{modelGB:1000},{downloadMbps:0},{fx:0},{duration:NaN},{currency:'??'}])assert.throws(()=>validate({...defaults,...change}))});
test('compare ranks by first run cost',()=>{const r=compare({...defaults},[{name:'A',hourly:2},{name:'B',hourly:1}]);assert.equal(r[0].name,'B')});
test('currency multiplier is not double counted in base costs',()=>near(estimate({...defaults,fx:1}).coldTotal,estimate({...defaults,fx:95}).coldTotal));
test('defaults are valid',()=>assert.ok(estimate(defaults).coldTotal>0));
test('malformed and pathological plans rejected',()=>{
 for(const p of [null,[], "bad",{duration:1e300},{duration:1e9,clip:0.1}]) assert.throws(()=>validate(p));
});
test('unknown imported properties are ignored',()=>assert.ok(!Object.hasOwn(validate({...defaults,untrustedField:'x'}),'untrustedField')));
