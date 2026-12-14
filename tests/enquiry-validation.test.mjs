import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEnquiry, validateArtwork, ValidationError } from '../supabase/functions/snj-enquiry/validation.mjs';
const valid = {request_id:'edfab692-7d0f-4e8a-b0a0-fc6a3b158703',name:'SNJ Test',phone:'9000000001',city:'Test City',enquiry_type:'product',product_size:'20 L'};
test('normalizes Indian and international phone numbers without losing country codes',()=>{
  assert.equal(normalizeEnquiry(valid).phone,'+919000000001');
  assert.equal(normalizeEnquiry({...valid,phone:'+44 7700 900123'}).phone,'+447700900123');
});
test('rejects invalid sizes, fractional quantities and missing product selection',()=>{
  for(const patch of [{product_size:'10 L'},{product_size:''},{quantity:'1.5'},{quantity:0},{quantity:1000001}])assert.throws(()=>normalizeEnquiry({...valid,...patch}),ValidationError);
});
test('requires a brand name for customized labels and rejects malformed colors',()=>{
  assert.throws(()=>normalizeEnquiry({...valid,enquiry_type:'customized'}),ValidationError);
  const custom=normalizeEnquiry({...valid,enquiry_type:'customized',brand_name:'My Restaurant',label_color:'#11684c',occasion:'restaurant'});
  assert.equal(custom.brand_name,'My Restaurant');
  assert.throws(()=>normalizeEnquiry({...valid,enquiry_type:'customized',brand_name:'My Restaurant',label_color:'red'}),ValidationError);
});
test('rejects bot trap content, malformed requests and excessively long messages',()=>{
  for(const patch of [{website:'spam'},{request_id:'invalid'},{message:'x'.repeat(2001)},{phone:'123'}])assert.throws(()=>normalizeEnquiry({...valid,...patch}),ValidationError);
});
test('accepts matching file signatures and rejects spoofed or oversized artwork',async()=>{
  const png=new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])],'logo.png',{type:'image/png'});
  assert.equal((await validateArtwork(png)).extension,'png');
  await assert.rejects(()=>validateArtwork(new File(['<svg/>'],'fake.png',{type:'image/png'})),ValidationError);
  await assert.rejects(()=>validateArtwork(new File([new Uint8Array(5242881)],'large.png',{type:'image/png'})),ValidationError);
});
