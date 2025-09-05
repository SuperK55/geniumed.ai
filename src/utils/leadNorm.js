function toE164BR(phone) {
    let p = String(phone).replace(/[^\d+]/g,'').replace(/^00/,'+');
    if (!p.startsWith('+')) {
      if (p.startsWith('55')) p = '+' + p;
      else if (p.length === 11) p = '+55' + p;  // 11 digits: +55 + phone
      else if (p.length === 10) p = '+55' + p;  // 10 digits: +55 + phone (not +5511)
      else p = '+55' + p;
    }
    
    if (p.length < 12 || p.length > 16) throw new Error('Invalid phone');
    return p;
}
  function mapSpecialty(s) {
    const map = { 'Psiquiatria':'Psychiatry','Neurologia':'Neurology','Infectologia':'Infectology','Geral':'General' };
    const out = map[s] || s;
    const valid = ['Psychiatry','Neurology','Infectology','General'];
    if (!valid.includes(out)) throw new Error('Invalid specialty');
    return out;
  }
  function cleanName(n) {
    const name = String(n||'').trim().replace(/\s+/g,' ');
    console.log(name);
    
    if (!/^[\p{L}\p{M}\s\-']+$/u.test(name)) throw new Error('Invalid name');
    return name;
  }
  module.exports = { toE164BR, mapSpecialty, cleanName };
  