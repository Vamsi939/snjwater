import { createClient } from 'npm:@supabase/supabase-js@2';
import { normalizeEnquiry, validateArtwork, ValidationError } from './validation.mjs';

const configuredOrigins = Deno.env.get('SNJ_ALLOWED_ORIGINS') || 'https://snj-pure-hydration.scalyalder2.chatgpt.site,http://127.0.0.1:4175,http://localhost:4175';
const allowedOrigins = new Set(configuredOrigins.split(',').map(value => value.trim()).filter(Boolean));
function dictionary(name: string): Record<string,string> { try {return JSON.parse(Deno.env.get(name) || '{}');} catch {return {};} }
const secretKeys = dictionary('SUPABASE_SECRET_KEYS');
const adminKey = secretKeys.default || Object.values(secretKeys)[0] || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const publicKeys = [...Object.values(dictionary('SUPABASE_PUBLISHABLE_KEYS')), Deno.env.get('SUPABASE_ANON_KEY')].filter(Boolean);
const projectUrl = Deno.env.get('SUPABASE_URL') || '';
const admin = createClient(projectUrl,adminKey,{auth:{persistSession:false,autoRefreshToken:false}});

async function privateHash(value: string) {
  const key = await crypto.subtle.importKey('raw',new TextEncoder().encode(adminKey),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)))).map(b=>b.toString(16).padStart(2,'0')).join('');
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') || '';
  const headers: Record<string,string> = {'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'apikey, authorization, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
  const respond = (body: unknown,status=200) => new Response(JSON.stringify(body),{status,headers});
  if (!allowedOrigins.has(origin)) return respond({error:'This origin is not allowed.'},403);
  headers['Access-Control-Allow-Origin'] = origin;
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers});
  if (req.method !== 'POST') return respond({error:'Method not allowed.'},405);
  // The function validates the public app API key itself, so the gateway JWT check is disabled.
  if (!publicKeys.includes(req.headers.get('apikey') || '')) return respond({error:'Invalid application key.'},401);

  let uploadedPath: string | null = null;
  try {
    if (Number(req.headers.get('content-length') || '0') > 6*1024*1024) return respond({error:'The uploaded request is too large.'},413);
    const contentType = req.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) return respond({error:'Submit the enquiry form as multipart data.'},415);
    // Stream into a bounded buffer so requests without Content-Length cannot exhaust upload memory.
    const reader = req.body?.getReader();
    if (!reader) return respond({error:'The enquiry is empty.'},400);
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 6*1024*1024) {await reader.cancel();return respond({error:'The uploaded request is too large.'},413);}
      chunks.push(value);
    }
    const body = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {body.set(chunk,offset);offset += chunk.byteLength;}
    const form = await new Response(body,{headers:{'Content-Type':contentType}}).formData();
    const payloadText = form.get('payload');
    if (typeof payloadText !== 'string' || payloadText.length > 12000) return respond({error:'Please check your enquiry details.'},400);
    let payload;
    try {payload = JSON.parse(payloadText);} catch {return respond({error:'Please check your enquiry details.'},400);}
    const enquiry = normalizeEnquiry(payload);
    const artworkEntry = form.get('artwork');
    const artwork = artworkEntry instanceof File && artworkEntry.size ? artworkEntry : null;
    if (artwork && enquiry.enquiry_type !== 'customized') throw new ValidationError('Artwork is available for customized bottle enquiries.');
    const artworkInfo = artwork ? await validateArtwork(artwork) : null;

    const {data: existing,error: existingError} = await admin.from('snj_enquiries').select('id').eq('request_id',enquiry.request_id).maybeSingle();
    if (existingError) throw new Error('enquiry_lookup_failed');
    if (existing) return respond({ok:true,id:existing.id});

    const ip = (req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown').split(',').at(-1)?.trim() || 'unknown';
    const {data: allowed,error: rateError} = await admin.rpc('snj_consume_enquiry_limit',{p_ip_hash:await privateHash('ip:'+ip),p_phone_hash:await privateHash('phone:'+enquiry.phone)});
    if (rateError) throw new Error('rate_limit_failed');
    if (!allowed) {headers['Retry-After']='900';return respond({error:'A few enquiries have already been sent. Please try again in 15 minutes, or contact SNJ on WhatsApp.'},429);}

    if (artwork && artworkInfo) {
      uploadedPath = `${enquiry.request_id}/${crypto.randomUUID()}.${artworkInfo.extension}`;
      const {error} = await admin.storage.from('snj-customer-artwork').upload(uploadedPath,artwork,{contentType:artworkInfo.contentType,upsert:false});
      if (error) throw new Error('artwork_upload_failed');
    }
    const {data: saved,error: saveError} = await admin.from('snj_enquiries').insert({...enquiry,artwork_path:uploadedPath,artwork_name:artworkInfo?.name || null}).select('id').single();
    if (saveError) {
      if (uploadedPath) {await admin.storage.from('snj-customer-artwork').remove([uploadedPath]);uploadedPath=null;}
      if (saveError.code === '23505') {
        const {data: duplicate} = await admin.from('snj_enquiries').select('id').eq('request_id',enquiry.request_id).maybeSingle();
        if (duplicate) return respond({ok:true,id:duplicate.id});
      }
      throw new Error('enquiry_save_failed');
    }
    return respond({ok:true,id:saved.id},201);
  } catch (error) {
    if (uploadedPath) await admin.storage.from('snj-customer-artwork').remove([uploadedPath]);
    if (error instanceof ValidationError) return respond({error:error.message},400);
    // Never log contact information, uploaded artwork, request bodies or API keys.
    console.error('SNJ enquiry could not be completed.');
    return respond({error:'We could not save your enquiry just now. Your details are still in the form. Please retry or contact SNJ on WhatsApp.'},503);
  }
});
