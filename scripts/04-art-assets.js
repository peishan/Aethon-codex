// ---------------------------------------------------------------------------
// AETHON CODEX ART ASSETS
// Keep these paths centralized so compressed WebP/PNG artwork can be swapped
// without touching the story or battle code.
// ---------------------------------------------------------------------------
const ART_ASSETS = {
  party: {
    san: 'assets/party/san.webp',
    joel: 'assets/party/joel.webp',
    aisyah: 'assets/party/aisyah.webp',
    mezstorm: 'assets/party/mezstorm.webp',
    eliz: 'assets/party/eliz.webp',
    senedra: 'assets/party/senedra.webp',
    zaki: 'assets/party/zaki.webp',
    soel: 'assets/party/soel.webp'
    // No portrait art yet for Ser Aldric or Sister Wren; they fall back to
    // their emoji icon. Add e.g. aldric: 'assets/party/aldric.webp' once the
    // files exist. ("mimi" has no matching party member, so it was removed.)
  },
  bosses: {
    // Boss art files were uploaded under an older, now-abandoned chapter
    // numbering scheme (e.g. "ch10-abyssal-leviathan.webp"), which no longer
    // matches the current chapterId values below. Re-mapped by boss NAME
    // (the one stable identifier) to the chapterId each boss actually uses
    // today. Files with no name-match to a current boss (ch14-ch20, ch22-
    // ch30, ch32, ch36-38, ch86 etc.) are leftover art from that earlier
    // draft and aren't wired to anything real yet.
    31: 'assets/boss/ch31-astral-devourer.webp',   // Astral Devourer
    33: 'assets/boss/ch62-veilshaper.webp',        // The Veilshaper
    34: 'assets/boss/ch13-frost-queen.webp',       // Eternal Frost Queen
    35: 'assets/boss/ch10-abyssal-leviathan.webp', // Abyssal Leviathan
    38: 'assets/boss/ch12-nexus-planarch.webp',    // Nexus Planarch
    39: 'assets/boss/ch39-temporal-fracture.webp', // Temporal Fracture
    40: 'assets/boss/ch40-the-last-guard.webp',    // The Last Guard
    41: 'assets/boss/ch41-scavenger-king.webp',    // Scavenger King
    42: 'assets/boss/ch42-debt-wraith.webp',       // Debt Wraith
    50: 'assets/boss/ch21-echo-of-aisyah.webp'     // Echo of Aisyah
    // Still missing art (using icon fallback): Infernal Tyrant(32),
    // Elder Dragon of Regret(36), Astral Lord(37), The Foreman(43),
    // Widow's Watch(44), Vanished Guide(45), The Room(46), Rustbound(47),
    // Unbroken Storm(48), Fading Familiar(49), The Tired Version(51),
    // The Splinter Court(54), The Unmended(56), The Relapse(57),
    // The Wayfinder(66), The Tidereaver(67), The Ledgerbound(68),
    // The Undertow(69), The Horizon Keeper(70).
  }
};

function getPartyArt(member) {
  return member && ART_ASSETS.party[member.id] ? ART_ASSETS.party[member.id] : '';
}

function getBossArt(chapterId) {
  return ART_ASSETS.bosses[Number(chapterId)] || '';
}

function safeImage(src, alt, className, fallback) {
  if (!src) return fallback;
  const escapedSrc = String(src).replace(/'/g, '&#39;');
  const escapedAlt = String(alt || '').replace(/'/g, '&#39;');
  return '<img class="' + className + '" src="' + escapedSrc + '" alt="' + escapedAlt +
    '" loading="lazy" decoding="async" fetchpriority="low" ' +
    'onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'">' +
    '<span class="' + className + '-fallback" style="display:none">' + fallback + '</span>';
}

