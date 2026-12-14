import { SNJ_CONFIG } from './config.js';
import { loadPublicContent, submitEnquiry } from './backend.js';
import { buildWhatsAppUrl } from './whatsapp.js';

'use strict';
const SNJ_PHONE = SNJ_CONFIG.phone;
const SNJ_DISPLAY_PHONE = '+91 81439 57997';
const sizes = ['250 ml', '500 ml', '1 L', '2 L', '5 L', '20 L'];
const menuButton = document.querySelector('.menu-toggle');
const mobileNav = document.querySelector('#mobile-nav');
function closeMenu() { if (!menuButton || !mobileNav) return; menuButton.setAttribute('aria-expanded', 'false'); menuButton.setAttribute('aria-label', 'Open navigation'); mobileNav.hidden = true; }
menuButton?.addEventListener('click', () => { const open = menuButton.getAttribute('aria-expanded') !== 'true'; menuButton.setAttribute('aria-expanded', String(open)); menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); mobileNav.hidden = !open; });
mobileNav?.querySelectorAll('a,button').forEach(el => el.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
document.addEventListener('click', e => { if (mobileNav && menuButton && !mobileNav.contains(e.target) && !menuButton.contains(e.target)) closeMenu(); });
window.matchMedia('(min-width: 769px)').addEventListener('change', e => { if(e.matches) closeMenu(); });

const enquiryDialog = document.querySelector('#enquiry-dialog');
const productDialog = document.querySelector('#product-dialog');
const processDialog = document.querySelector('#process-dialog');
let activeSize = '1 L';
const descriptions = {
  '250 ml': 'A compact bottle for a refreshing sip, meetings and occasions.',
  '500 ml': 'An easy-to-carry size for everyday hydration on the move.',
  '1 L': 'A convenient choice to keep refreshing water close throughout your day.',
  '2 L': 'More refreshment in our updated 2 litre bottle design.',
  '5 L': 'A larger bottle with a carry handle for convenient everyday use.',
  '20 L': 'Our large-capacity water can. Contact SNJ for supply and order enquiries.'
};
function selectSize(size) {
  if (!sizes.includes(size)) return;
  activeSize = size;
  const picture = document.querySelector('#selected-product-image');
  const item = catalogue.get(size);
  if(picture && item){picture.src=item.image_path;picture.alt=`${item.name} purified drinking water bottle`;}
  const heading = document.querySelector('#selected-size');
  const description = document.querySelector('#product-description');
  if (heading) heading.textContent = size;
  if (description) description.textContent = descriptions[size];
  document.querySelectorAll('[data-select-size]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.selectSize === size)));
}
document.querySelectorAll('[data-size]').forEach(btn => btn.addEventListener('click', () => {selectSize(btn.dataset.size); productDialog?.showModal();}));
document.querySelectorAll('[data-select-size]').forEach(btn => btn.addEventListener('click', () => selectSize(btn.dataset.selectSize)));
function openEnquiry(interest) {
  productDialog?.close();
  const select = document.querySelector('select[name="interest"]');
  const valid = Array.from(select?.options || []).some(option => option.value === interest);
  if (select) select.value = valid ? interest : 'Bulk supply / other enquiry';
  const title = document.querySelector('#enquiry-heading');
  if (title) title.textContent = interest === 'Distributor enquiry' ? 'Become an SNJ Distributor' : interest === 'Customized bottles' ? 'Your Brand. Your Bottle.' : 'Enquire with SNJ';
  initializeEnquiry(interest);
  enquiryDialog?.showModal();
}
document.querySelectorAll('[data-enquire]').forEach(btn => btn.addEventListener('click', () => openEnquiry(btn.dataset.enquire)));
document.querySelector('#product-enquire')?.addEventListener('click', () => openEnquiry(`${activeSize} bottles`));
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('.dialog-close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target !== dialog) return; const rect = dialog.getBoundingClientRect(); if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close(); });
  dialog.addEventListener('close', () => { if (dialog === processDialog) pauseVideo(); });
});
let requestFingerprint = '';
let pendingRequestId = '';
let sendingEnquiry = false;
let videoUrl = SNJ_CONFIG.processingVideoUrl || '';
const catalogue = new Map(sizes.map(size=>[size,{image_path:`assets/SNJ-${size.replaceAll(' ','')}.png`,name:`SNJ ${size}`} ]));
const form = document.querySelector('#enquiry-form');
const successPanel = document.querySelector('#enquiry-success');

function updateCustomFields() {
  if (!form) return;
  const interest = form.elements.interest.value;
  const customized = interest === 'Customized bottles';
  const title = document.querySelector('#enquiry-heading');
  if(title)title.textContent=interest === 'Distributor enquiry' ? 'Become an SNJ Distributor' : customized ? 'Your Brand. Your Bottle.' : 'Enquire with SNJ';
  document.querySelector('#custom-enquiry-fields').hidden = !customized;
  form.elements.brand_name.required = customized;
  const productSize = sizes.find(size=>interest === `${size} bottles`);
  if (productSize) form.elements.product_size.value = productSize;
  form.elements.product_size.required = Boolean(productSize);
}
function initializeEnquiry(interest) {
  enquiryDialog?.classList.remove('whatsapp-ready');
  if (successPanel && !successPanel.hidden) {
    form.reset();
    form.hidden = false;
    successPanel.hidden = true;
    requestFingerprint = '';
    pendingRequestId = '';
    delete successPanel.dataset.requestId;
    form.elements.interest.value = interest;
  }
  document.querySelector('#enquiry-error').hidden = true;
  if (interest === 'Customized bottles') {
    const brand = document.querySelector('#preview-brand-input')?.value.trim();
    const label = document.querySelector('#preview-tagline-input')?.value.trim();
    if (brand) form.elements.brand_name.value = brand;
    if (label) form.elements.label_text.value = label;
  }
  updateCustomFields();
}
form?.elements.interest.addEventListener('change',updateCustomFields);
function enquiryPayload() {
  const data = new FormData(form);
  const interest = String(data.get('interest'));
  const selectedSize = sizes.find(size=>interest === `${size} bottles`);
  return {
    name:String(data.get('name')).trim(),phone:String(data.get('phone')).trim(),city:String(data.get('city')).trim(),
    enquiry_type:interest === 'Customized bottles' ? 'customized' : interest === 'Distributor enquiry' ? 'distributor' : selectedSize ? 'product' : 'bulk',
    product_size:selectedSize || String(data.get('product_size') || ''),quantity:String(data.get('quantity') || ''),
    message:String(data.get('message') || '').trim(),website:String(data.get('website') || ''),
    brand_name:String(data.get('brand_name') || '').trim(),label_text:String(data.get('label_text') || '').trim(),
    occasion:String(data.get('occasion') || ''),label_color:document.querySelector('[data-label-color][aria-pressed=true]')?.dataset.labelColor || '#0045b5',
  };
}
form?.addEventListener('submit',async event=>{
  event.preventDefault();
  if (sendingEnquiry || !form.reportValidity()) return;
  const errorPanel = document.querySelector('#enquiry-error');
  const button = form.querySelector('[type=submit]');
  const buttonLabel = button.querySelector('span');
  const payload = enquiryPayload();
  const artwork = payload.enquiry_type === 'customized' ? form.elements.artwork.files[0] : null;
  if (artwork && (artwork.size > 5*1024*1024 || !['image/png','image/jpeg','application/pdf'].includes(artwork.type))) {
    errorPanel.textContent='Choose a PNG, JPEG or PDF file, 5 MB or smaller.';errorPanel.hidden=false;return;
  }
  const fingerprint = JSON.stringify(payload)+JSON.stringify(artwork ? [artwork.name,artwork.size,artwork.lastModified] : null);
  if(fingerprint !== requestFingerprint || !pendingRequestId) {pendingRequestId=crypto.randomUUID();requestFingerprint=fingerprint;}
  payload.request_id = pendingRequestId;
  const whatsappUrl = buildWhatsAppUrl(payload,SNJ_PHONE,artwork?.name);
  const saveStatus = document.querySelector('#enquiry-save-status');
  const editButton = document.querySelector('#send-another-enquiry');
  document.querySelector('#enquiry-success-name').textContent=payload.name;
  document.querySelector('#enquiry-followup').href=whatsappUrl;
  document.querySelector('#enquiry-artwork-note').hidden=!artwork;
  successPanel.dataset.requestId=payload.request_id;
  saveStatus.textContent='Saving a website copy of your enquiry…';
  saveStatus.dataset.state='pending';
  sendingEnquiry=true;button.disabled=true;editButton.disabled=true;
  form.setAttribute('aria-busy','true');buttonLabel.textContent='Preparing…';errorPanel.hidden=true;
  form.hidden=true;successPanel.hidden=false;
  enquiryDialog.classList.add('whatsapp-ready');
  enquiryDialog.scrollTop=0;
  successPanel.focus();
  // Open during the customer's click, before awaiting the optional database copy.
  // The visible link is also available if their browser blocks new tabs.
  try {window.open(whatsappUrl,'_blank','noopener,noreferrer');} catch {}
  try {
    await submitEnquiry(payload,artwork);
    if(successPanel.dataset.requestId===payload.request_id){
      saveStatus.textContent=artwork ? 'A copy of your enquiry and artwork has also been saved privately with SNJ.' : 'A copy of your enquiry has also been saved with SNJ.';
      saveStatus.dataset.state='saved';
    }
  } catch {
    if(successPanel.dataset.requestId===payload.request_id){
      saveStatus.textContent=artwork ? 'The website copy and artwork could not be confirmed. You can still send your message and attach the artwork in WhatsApp.' : 'The website copy could not be confirmed. You can still send all your details in WhatsApp.';
      saveStatus.dataset.state='failed';
    }
  } finally {
    sendingEnquiry=false;button.disabled=false;editButton.disabled=false;
    form.removeAttribute('aria-busy');buttonLabel.textContent='Continue to WhatsApp';
  }
});
document.querySelector('#send-another-enquiry')?.addEventListener('click',()=>{
  if(sendingEnquiry)return;
  enquiryDialog?.classList.remove('whatsapp-ready');
  form.hidden=false;successPanel.hidden=true;
  form.elements.name.focus();
});

const processingVideo = document.querySelector('#processing-video');
function pauseVideo() {processingVideo?.pause();}
document.querySelector('#watch-process')?.addEventListener('click',()=>{
  const empty=document.querySelector('#video-pending');
  const error=document.querySelector('#video-error');
  const available=Boolean(videoUrl);
  processingVideo.hidden=!available;empty.hidden=available;error.hidden=true;
  processDialog.showModal();
  if(available){
    if(processingVideo.getAttribute('src')!==videoUrl)processingVideo.src=videoUrl;
    processingVideo.play().catch(()=>{});
  }
});
processingVideo?.addEventListener('error',()=>{document.querySelector('#video-error').hidden=false;});
document.querySelectorAll('[data-close-process]').forEach(link=>link.addEventListener('click',()=>processDialog.close()));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseVideo();});
loadPublicContent().then(({settings,products})=>{
  if(settings?.processing_video_url){
    try {const url=new URL(settings.processing_video_url);if(url.protocol==='https:')videoUrl=url.href;}catch{}
  }
  for(const product of products)if(sizes.includes(product.capacity))catalogue.set(product.capacity,product);
}).catch(()=>{});


const brandInput = document.querySelector('#preview-brand-input');
const taglineInput = document.querySelector('#preview-tagline-input');
function updateLabel() {const brand=document.querySelector('#preview-brand'); const tagline=document.querySelector('#preview-tagline'); if(brand)brand.textContent=brandInput.value.trim()||'YOUR BRAND'; if(tagline)tagline.textContent=taglineInput.value.trim()||'PURIFIED DRINKING WATER';}
brandInput?.addEventListener('input', updateLabel);
taglineInput?.addEventListener('input', updateLabel);
document.querySelectorAll('[data-label-color]').forEach(btn=>btn.addEventListener('click',()=>{const label=document.querySelector('.custom-label');label.style.background=`linear-gradient(#fff,#f9fdff 70%,${btn.dataset.labelColor} 71%,${btn.dataset.labelColor})`;label.style.color=btn.dataset.labelColor;document.querySelectorAll('[data-label-color]').forEach(el=>el.setAttribute('aria-pressed',String(el===btn)));}));

if (!document.body.classList.contains('custom-page') && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {for (const entry of entries) {if(entry.isIntersecting)document.querySelectorAll('.desktop-nav a').forEach(link=>link.classList.toggle('active',link.getAttribute('href')==='#'+entry.target.id));}}, {rootMargin:'-10% 0px -60% 0px'});
  ['home','products','about','quality','contact'].forEach(id=>{const section=document.getElementById(id);if(section)observer.observe(section);});
}
