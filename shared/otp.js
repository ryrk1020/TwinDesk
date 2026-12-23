// TwinDesk — Copyright (C) 2026 inukaasith. GPL-3.0, see LICENSE.
// A one-time code in a notification's text ("Your code is 482913", "G-482913 is your Google
// verification code", "OTP: 4829-13"): the digits, for a Copy button on the notification here and
// in the lists. Only next to a word that says it's a code, so an order number or a price doesn't
// count. otpOf(text) → '482913' | ''. Main process (require) and pages (window.Otp).
'use strict';

(function (root) {
  const WORDS = /\b(?:code|otp|one[- ]time|passcode|pass code|verification|verify|security|login|log-in|sign[- ]in|2fa|two[- ]factor|pin|token|authenticat\w*|confirm\w*)\b|кода?|код\b|コード|验证码|驗證碼|校验码|校驗碼|动态码|動態碼|动态密码|動態密碼|动态口令|一次性密码|一次性密碼|确认码|確認碼|登录码|登入碼|인증번호|認証|인증|รหัส|कोड|رمز|කේතය/i;
  // The same in the other languages the apps speak, with or without the accents (texts often leave
  // them out). Whole phrases: "código" or "kod" alone may be a postal, discount or customer code.
  const PHRASES = new RegExp([
    'c[oó]digo de (?:verifica|seguridad|seguran[cç]a|acceso|acesso|autentica|inicio de sesi)', // Spanish, Portuguese
    '(?:c[oó]digo|clave|contrase[ñn]a|senha) de (?:(?:un solo|[uú]nico) uso|uso [uú]nico)',
    '(?:codice|password) (?:di (?:verifica|sicurezza|conferma|accesso|autenticazione)|monouso)', // Italian
    '(?:best(?:ä|ae?)tigungs|verifizierungs|verifikations|authentifizierungs|sicherheits|anmelde|zugangs|einmal)code|einmal(?:passwort|kennwort)', // German
    'kod(?:u|em)? (?:weryfikacyjn|potwierdzaj|autoryzac|uwierzytelniaj|jednorazow|bezpiecze[ńn]stwa|logowania|dost[ęe]pu)', // Polish
    'has[łl]o jednorazow|jednorazow[ey] (?:kod|has[łl]o)',
    '(?:do[ğg]rulama|onay|g[üu]venl[iİ]k|g[iİ]r[iİ][şs]|tek kullan[ıi]ml[ıi]k) (?:kod|[şs][iİ]fre)', // Turkish
    'קוד ה?(?:אימות|אבטחה|כניסה|גישה|זיהוי)|(?:קוד|סיסמה) ה?חד[ -]פעמי', // Hebrew
    '(?:ਤਸਦੀਕ|ਸੁਰੱਖਿਆ) ਕੋਡ', // Punjabi
  ].join('|'), 'i');
  const saysCode = (s) => WORDS.test(s) || PHRASES.test(s);
  // 4–8 digits, alone or in two groups ("482 913", "4829-13"); a G- prefix (Google) is allowed.
  const CODE = /(?:^|[^\w.,:/+-]|[^\d\s]:)(?:G-)?(\d{3,4}[ -]\d{2,4}|\d{4,8})(?![\w%/]|[.,]\d|:\d)/g;

  // A "code" that isn't a one-time one: a zip code, a promo code, an error code…
  const OTHER = 'zip|postal|area|country|promo|promotion(?:al)?|discount|coupon|voucher|gift|referral|invite|bar|qr|dress|source|error|status|fault|tracking|sort|swift|bic|ifsc|hs|colou?r|product|item|tax';
  const OTHER_CODE = new RegExp(`\\b(?:${OTHER})[ -]codes?\\b`, 'gi');
  const OTHER_END = new RegExp(`\\b(?:${OTHER})[ -]codes?\\s*(?:is|was|:|#|no\\.?)?\\s*$`, 'i');
  // Right before the digits: money ("$1250", "Rs. 5000"), a card, account or order number, a
  // country code ("+44 7911…").
  const MONEY = /(?:[$€£¥₹₩₦₱₺₪]|\b(?:rs|inr|usd|eur|gbp|lkr|aud|cad)\.?)\s*$/i;
  const NUMBER_OF = /(?:\b(?:ending(?: in)?|ends in|account|acct|a\/c|card|order|invoice|package|parcel|tracking|ref(?:erence)?|room|flight|seat)\s*(?:no\.?|number|#)?\s*[:#]?\s*|#\s*|\+\d{1,3}[ -]?)$/i;
  // Such numbers in the other languages ("tarjeta terminada en 4821", "konta nr 948201"), where the
  // word can also come right after the digits ("1500 €", "4821 ile biten kart"). A colon counts after
  // an order word or a word for "number", but not after just a card or account word: "código de
  // verificación de tu cuenta: 482913" is a code.
  const ORDER_MORE = 'pedido|ordine|bestellung|(?:bestell|konto|karten)-?(?:nummer|nr\\.?)|zam[óo]wieni[ae]|s[iİ]par[iİ][şs]|הזמנה';
  const CARD_MORE = 'terminad[ao] en|termina (?:en|con|in)|final|tarjeta|cuenta|cart[ãa]o|conta|carta|conto|endet auf|endung|karte|konto|ko[ńn]cz\\S+ si[ęe] na|kart[aąęy]|konta|rachunku|hesap|כרטיס|חשבון';
  const NO_MORE = ' (?:n[uúù]m\\S*|n\\S{0,2}|מספר)';
  const NUMBER_OF_MORE = new RegExp(`(?:(?:${ORDER_MORE})(?:${NO_MORE})?\\s*:?|(?:${CARD_MORE})(?:${NO_MORE}\\s*:?)?)\\s*\\**$`, 'i');
  // Not when the currency belongs to the next amount ("Your code is 482913 $45.90 at Amazon").
  const AFTER = /^\s?(?:(?:[€$₺₪]|(?:eur|euros?|reais|z[łl]|pln|tl)(?!\p{L}))(?!\s?\d)|ile biten|numaral[ıi])/iu;

  function otpOf(text) {
    const raw = String(text || '');
    if (!raw) return '';
    // The other kinds of code don't count as a code word.
    const t = raw.replace(OTHER_CODE, (w) => ' '.repeat(w.length));
    if (!saysCode(t)) return '';
    let best = '';
    for (const m of t.matchAll(CODE)) {
      const digits = m[1].replace(/\D/g, '');
      if (digits.length < 4 || digits.length > 8) continue;
      if (/^(19|20)\d\d$/.test(digits) && !/\d[ -]\d/.test(m[1])) continue; // a year
      const start = m.index + m[0].length - m[1].length;
      const lead = raw.slice(Math.max(0, start - 24), start).replace(/G-$/, '');
      if (OTHER_END.test(lead) || MONEY.test(lead) || NUMBER_OF.test(lead)) continue;
      const after = raw.slice(start + m[1].length);
      if (NUMBER_OF_MORE.test(lead) || AFTER.test(after)) continue;
      // More digit groups around it: a date (2026-10-08) or a phone number (+44 7911 123456).
      if (/^[ -/]\d{2,}/.test(after) || /\d[ -]$/.test(lead)) continue;
      best = digits;
      // The first code after a code word wins ("Code 1234 for order 99887766").
      const before = t.slice(Math.max(0, m.index - 40), m.index);
      if (saysCode(before)) return digits;
    }
    return best;
  }

  // A code put on the clipboard by itself (Notifications › Copy codes by themselves): kept out of
  // clipboard sync and history (each clipboard module asks isQuiet before sending or keeping), and
  // taken off the clipboard after 2 minutes if it's still there. Main process only.
  const quiet = new Map(); // text -> until
  function isQuiet(text) {
    const now = Date.now();
    for (const [k, until] of quiet) if (until < now) quiet.delete(k);
    return typeof text === 'string' && quiet.has(text.trim());
  }
  function quietCopy(code, clipboard) {
    if (!code) return;
    const cb = clipboard || require('electron').clipboard;
    quiet.set(code, Date.now() + 5 * 60000);
    cb.writeText(code);
    const t = setTimeout(() => { Promise.resolve().then(() => cb.readText()).then((now) => { if (String(now || '') === code) cb.writeText(''); }).catch(() => {}); }, 120000);
    if (t && t.unref) t.unref();
  }

  const api = { otpOf, isQuiet, quietCopy };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Otp = api;
})(typeof window !== 'undefined' ? window : globalThis);
