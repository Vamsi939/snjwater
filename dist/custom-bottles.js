import './app.js';

const cards=Array.from(document.querySelectorAll('.design-card'));
const dialog=document.querySelector('#design-dialog');
const preview=document.querySelector('#design-preview');
let selected=0;

function showDesign(index){
  selected=(index+cards.length)%cards.length;
  const card=cards[selected];
  const photo=card.querySelector('.photo-crop');
  const image=preview.querySelector('img');
  for(const variable of ['--image-width','--image-left','--image-top','--crop-aspect'])preview.style.setProperty(variable,photo.style.getPropertyValue(variable));
  image.src=photo.querySelector('img').getAttribute('src');
  image.alt=card.dataset.designTitle+' custom bottle label example';
  document.querySelector('#design-dialog-title').textContent=card.dataset.designTitle;
  document.querySelector('#design-counter').textContent=`Design ${selected+1} of ${cards.length}`;
}
function openGallery(index){showDesign(index);dialog.showModal();}
cards.forEach((card,index)=>card.addEventListener('click',()=>openGallery(index)));
document.querySelector('#open-gallery')?.addEventListener('click',()=>openGallery(0));
document.querySelector('#previous-design')?.addEventListener('click',()=>showDesign(selected-1));
document.querySelector('#next-design')?.addEventListener('click',()=>showDesign(selected+1));
dialog?.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();showDesign(selected-1);}if(event.key==='ArrowRight'){event.preventDefault();showDesign(selected+1);}});

function addEnquiryContext(message,occasion){
  const form=document.querySelector('#enquiry-form');
  if(occasion)form.elements.occasion.value=occasion;
  if(message && !form.elements.message.value.includes(message)){
    const combined=[form.elements.message.value.trim(),message].filter(Boolean).join('\n');
    if(combined.length<=form.elements.message.maxLength)form.elements.message.value=combined;
  }
}
function customRequest(message,occasion){
  if(dialog.open)dialog.close();
  document.querySelector('#custom-enquiry-trigger').click();
  addEnquiryContext(message,occasion);
}
document.querySelector('#enquire-design')?.addEventListener('click',()=>customRequest('Preferred label style: '+cards[selected].dataset.designTitle));
document.querySelectorAll('[data-custom-enquiry]').forEach(button=>button.addEventListener('click',()=>customRequest('Interested in: '+button.dataset.customEnquiry,button.dataset.occasion)));
