import { SNJ_CONFIG } from './config.js';

const baseUrl = SNJ_CONFIG.supabaseUrl.replace(/\/$/,'');
const appHeaders = {apikey:SNJ_CONFIG.publishableKey};
export async function loadPublicContent() {
  if (!baseUrl || !SNJ_CONFIG.publishableKey) return {settings:null,products:[]};
  const read = async path => {
    const response = await fetch(baseUrl+'/rest/v1/'+path,{headers:appHeaders,signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Public content unavailable.');
    return response.json();
  };
  const [settings,products] = await Promise.allSettled([
    read('snj_site_settings?id=eq.1&select=processing_video_url,contact_phone,contact_display'),
    read('snj_products?select=capacity,name,image_path&order=display_order.asc')
  ]);
  return {settings:settings.status === 'fulfilled' ? settings.value[0] : null, products:products.status === 'fulfilled' ? products.value : []};
}

export async function submitEnquiry(payload,artwork) {
  if (!baseUrl || !SNJ_CONFIG.publishableKey) throw new Error('Online enquiries are not available just now. Please contact SNJ on WhatsApp.');
  const body = new FormData();
  body.append('payload',JSON.stringify(payload));
  if (artwork?.size) body.append('artwork',artwork);
  let response;
  try {
    response = await fetch(baseUrl+'/functions/v1/snj-enquiry',{method:'POST',headers:appHeaders,body,signal:AbortSignal.timeout(25000)});
  } catch {
    throw new Error('We could not confirm your enquiry. Your details are still here. Please retry, or contact SNJ on WhatsApp.');
  }
  let result;
  try {result = await response.json();} catch {throw new Error('We could not confirm your enquiry. Please retry or contact SNJ on WhatsApp.');}
  if (!response.ok || result.ok !== true || typeof result.id !== 'string') {
    throw new Error(typeof result.error === 'string' ? result.error : 'We could not save your enquiry. Please try again.');
  }
  return result;
}
