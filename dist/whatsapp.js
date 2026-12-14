const enquiryNames = {
  distributor: 'Distributor enquiry',
  customized: 'Customized bottle enquiry',
  product: 'Water bottle enquiry',
  bulk: 'Bulk supply / other enquiry',
};
const occasions = {
  event: 'Event / corporate gathering',
  'special occasion': 'Wedding / special occasion',
  restaurant: 'Restaurant / catering',
  other: 'Other occasion',
};
const colors = {'#0045b5':'Blue','#11684c':'Green','#a07631':'Gold','#262c39':'Charcoal'};

export function buildWhatsAppUrl(payload, phone, artworkName = '') {
  const customized = payload.enquiry_type === 'customized';
  const title = customized && payload.occasion === 'restaurant'
    ? 'Restaurant / catering bottle enquiry'
    : enquiryNames[payload.enquiry_type] || 'Water enquiry';
  const lines = ["Hello SNJ, I'd like to make an enquiry.", '', `Enquiry: ${title}`];
  const add = (label, value) => {
    if (value !== undefined && value !== null && String(value).trim()) lines.push(`${label}: ${String(value).trim()}`);
  };
  add('Name', payload.name);
  add('Phone', payload.phone);
  add('City / location', payload.city);
  add('Bottle size', payload.product_size);
  add('Approximate quantity', payload.quantity);
  if (customized) {
    add('Name / brand on label', payload.brand_name);
    add('Label text', payload.label_text);
    add('Occasion', occasions[payload.occasion] || payload.occasion);
    const color = payload.label_color;
    add('Label color', colors[color] ? `${colors[color]} (${color})` : color);
    if (artworkName) add('Artwork file', `${artworkName} (to be attached separately in WhatsApp)`);
  }
  if (payload.message?.trim()) lines.push('', 'Message:', payload.message.trim());
  return `https://wa.me/${String(phone).replace(/\D/g, '')}?text=${encodeURIComponent(lines.join('\n'))}`;
}
