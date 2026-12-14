import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildWhatsAppUrl} from '../dist/whatsapp.js';

const contact={name:'Example & Co',phone:'+91 90000 00000',city:'Vijayawada',quantity:'500',product_size:'1 L'};
const message = (payload, artwork) => new URL(buildWhatsAppUrl(payload,'+91 81439 57997',artwork)).searchParams.get('text');

test('distributor enquiry includes contact, supply details and multiline text without claiming delivery',()=>{
  const url=new URL(buildWhatsAppUrl({...contact,enquiry_type:'distributor',message:'Supply for shops & cafés.\nMorning delivery? #SNJ'},'+91 81439 57997'));
  assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/918143957997');
  const text=url.searchParams.get('text');
  for(const value of ['Distributor enquiry','Example & Co','+91 90000 00000','Vijayawada','1 L','500','Supply for shops & cafés.\nMorning delivery? #SNJ'])assert.ok(text.includes(value),value);
  assert.doesNotMatch(text,/submitted|received|delivered/i);
});
test('restaurant message includes every customization field, color and artwork filename',()=>{
  const text=message({...contact,enquiry_type:'customized',occasion:'restaurant',brand_name:'River House',label_text:'స్వాగతం',label_color:'#11684c',message:'Preferred label style: Sage & White'},'our label.png');
  for(const value of ['Restaurant / catering bottle enquiry','Name / brand on label: River House','Label text: స్వాగతం','Occasion: Restaurant / catering','Green (#11684c)','Artwork file: our label.png (to be attached separately in WhatsApp)','Preferred label style: Sage & White'])assert.ok(text.includes(value),value);
});
test('custom occasion is named clearly and empty optional fields are omitted',()=>{
  const text=message({...contact,enquiry_type:'customized',occasion:'special occasion',brand_name:'A & B',label_text:'',quantity:'',message:'',label_color:'#a07631'});
  assert.ok(text.includes('Wedding / special occasion'));assert.ok(text.includes('Gold (#a07631)'));
  assert.doesNotMatch(text,/Label text:|Approximate quantity:|Artwork file:|Message:/);
});
test('product and bulk messages do not include stale custom-label fields',()=>{
  for(const type of ['product','bulk']){
    const text=message({...contact,enquiry_type:type,occasion:'restaurant',brand_name:'Old name',label_text:'Old line',label_color:'#11684c'},'old.png');
    assert.ok(text.includes(type==='product'?'Water bottle enquiry':'Bulk supply / other enquiry'));
    assert.doesNotMatch(text,/Old name|Old line|Artwork file:|Label color:|Occasion:/);
  }
});
