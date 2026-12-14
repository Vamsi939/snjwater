export const PRODUCT_SIZES = ['250 ml','500 ml','1 L','2 L','5 L','20 L'];
export class ValidationError extends Error {}
const text = (value, max, label, min = 0) => {
  if (value != null && typeof value !== 'string') throw new ValidationError(`${label} is invalid.`);
  const result = (value || '').trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  if (result.length < min || result.length > max) throw new ValidationError(`${label} must be ${min ? `${min}–` : 'at most '}${max} characters.`);
  return result;
};
export function normalizeEnquiry(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new ValidationError('Please check your enquiry details.');
  if (payload.website) throw new ValidationError('Please try again.');
  const requestId = text(payload.request_id, 36, 'Request reference', 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) throw new ValidationError('Please reopen the enquiry form and try again.');
  let phone = text(payload.phone, 25, 'Phone number', 7).replace(/[\s()\-]/g,'');
  if (!/^\+?\d{10,15}$/.test(phone)) throw new ValidationError('Enter a valid phone number with 10–15 digits.');
  if (/^\d{10}$/.test(phone)) phone = '+91' + phone;
  if (!phone.startsWith('+')) phone = '+' + phone;
  const type = payload.enquiry_type;
  if (!['product','distributor','customized','bulk'].includes(type)) throw new ValidationError('Choose an enquiry type.');
  const size = text(payload.product_size, 10, 'Bottle size');
  if (size && !PRODUCT_SIZES.includes(size)) throw new ValidationError('Choose an available bottle size.');
  if (type === 'product' && !size) throw new ValidationError('Choose a bottle size.');
  let quantity = null;
  if (payload.quantity != null && payload.quantity !== '') {
    if (!/^\d+$/.test(String(payload.quantity))) throw new ValidationError('Enter a whole number for quantity.');
    quantity = Number(payload.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000000) throw new ValidationError('Quantity must be between 1 and 1,000,000.');
  }
  const brandName = text(payload.brand_name, 100, 'Name on label', type === 'customized' ? 2 : 0);
  const labelText = text(payload.label_text, 80, 'Label text');
  const labelColor = text(payload.label_color, 7, 'Label color');
  if (labelColor && !/^#[0-9a-f]{6}$/i.test(labelColor)) throw new ValidationError('Choose a valid label color.');
  const occasion = text(payload.occasion, 20, 'Occasion');
  if (occasion && !['event','special occasion','restaurant','other'].includes(occasion)) throw new ValidationError('Choose an occasion.');
  return {
    request_id: requestId,
    name: text(payload.name, 80, 'Name', 2),
    phone,
    city: text(payload.city, 120, 'City / location', 2),
    enquiry_type: type,
    product_size: size || null,
    quantity,
    message: text(payload.message, 2000, 'Message'),
    brand_name: type === 'customized' ? brandName : null,
    label_text: type === 'customized' ? labelText : null,
    label_color: type === 'customized' && labelColor ? labelColor : null,
    occasion: type === 'customized' ? occasion || null : null,
  };
}
export async function validateArtwork(file) {
  if (!file || file.size === 0) return null;
  if (file.size > 5 * 1024 * 1024) throw new ValidationError('Artwork must be 5 MB or smaller.');
  const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer());
  const png = bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i] === v);
  const jpg = bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const pdf = bytes.length >= 5 && String.fromCharCode(...bytes.slice(0,5)) === '%PDF-';
  const expected = {'image/png': [png,'png'], 'image/jpeg': [jpg,'jpg'], 'application/pdf': [pdf,'pdf']}[file.type];
  if (!expected || !expected[0]) throw new ValidationError('Upload a valid PNG, JPEG or PDF artwork file.');
  return {extension: expected[1],contentType: file.type,name: file.name.replace(/[\u0000-\u001f]/g,'').slice(0,120)};
}
