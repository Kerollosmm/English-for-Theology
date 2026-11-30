/**
 * Sacred Manuscript & Antique Gold — Brand Emblem SVG & Dynamic Icon Pipeline
 *
 * Single source of truth for:
 *  - Header brand mark geometry & metallic gold gradients
 *  - Dynamic SVG data-URI browser favicon (<link rel="icon">)
 *  - Offscreen HTML5 <canvas> 512x512 PNG generation for apple-touch-icon & PWA manifest
 */

export interface BrandSvgOptions {
  /** Full-bleed square with 80% Android maskable safe-zone inset */
  maskable?: boolean;
  /** Optional explicit width/height attributes on the root SVG */
  size?: number;
}

/**
 * Generates the standalone vector-grade SVG string for the ST250
 * "Sacred Manuscript & Antique Gold" emblem:
 * - Rounded-square deep obsidian badge (#15181E) with hairline antique gold border (#D4AF37)
 * - Open sacred manuscript/codex pages with delicate illuminated script lines
 * - Classical radiant cross centered above the open pages
 * - Flanking acoustic soundwave arcs representing spoken theological pronunciation
 */
export function buildBrandEmblemSvg(options: BrandSvgOptions = {}): string {
  const { maskable = false, size } = options;
  const sizeAttrs = size ? ` width="${size}" height="${size}"` : '';

  const innerArtwork = `
    <!-- Soft radial gold halo behind cross & open manuscript -->
    <circle cx="256" cy="236" r="146" fill="url(#st250-halo)" />

    <!-- Subtle acoustic soundwave arcs flanking the cross -->
    <path
      d="M178 136a78 78 0 0 0 0 80"
      fill="none"
      stroke="url(#st250-gold-soft)"
      stroke-width="11"
      stroke-linecap="round"
    />
    <path
      d="M144 114a112 112 0 0 0 0 124"
      fill="none"
      stroke="url(#st250-gold-faint)"
      stroke-width="9"
      stroke-linecap="round"
    />
    <path
      d="M334 136a78 78 0 0 1 0 80"
      fill="none"
      stroke="url(#st250-gold-soft)"
      stroke-width="11"
      stroke-linecap="round"
    />
    <path
      d="M368 114a112 112 0 0 1 0 124"
      fill="none"
      stroke="url(#st250-gold-faint)"
      stroke-width="9"
      stroke-linecap="round"
    />

    <!-- Delicate classical cross above the open manuscript -->
    <g stroke="url(#st250-gold)" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M256 96V208M212 140H300" stroke-width="16" />
      <!-- Subtle diamond finial tips -->
      <circle cx="256" cy="96" r="5" fill="#F3E5AB" stroke="none" />
      <circle cx="212" cy="140" r="4.5" fill="#F3E5AB" stroke="none" />
      <circle cx="300" cy="140" r="4.5" fill="#F3E5AB" stroke="none" />
    </g>

    <!-- Open sacred manuscript pages (layered outer folio cover + luminous inner leaves) -->
    <path
      d="M106 232c52 0 108 14 150 44 42-30 98-44 150-44v150c-52 0-108 12-150 40-42-28-98-40-150-40V232z"
      fill="url(#st250-page-fill)"
      stroke="url(#st250-gold)"
      stroke-width="15"
      stroke-linejoin="round"
    />

    <!-- Central manuscript spine crease -->
    <path
      d="M256 276v146"
      stroke="url(#st250-gold)"
      stroke-width="13"
      stroke-linecap="round"
    />

    <!-- Subtle lower book binding base curves -->
    <path
      d="M126 396c44 2 90 12 130 34 40-22 86-32 130-34"
      fill="none"
      stroke="url(#st250-gold-soft)"
      stroke-width="9"
      stroke-linecap="round"
    />

    <!-- Refined illuminated script lines on left & right pages -->
    <g stroke="url(#st250-gold-soft)" stroke-width="9.5" stroke-linecap="round" fill="none">
      <path d="M144 276c28 2 52 9 72 20" />
      <path d="M144 314c28 2 52 9 72 20" />
      <path d="M144 350c22 2 42 7 58 15" />

      <path d="M368 276c-28 2-52 9-72 20" />
      <path d="M368 314c-28 2-52 9-72 20" />
      <path d="M368 350c-22 2-42 7-58 15" />
    </g>
  `;

  const sharedGradients = `
    <linearGradient id="st250-bg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="512" y2="512">
      <stop offset="0%" stop-color="#1A1E26" />
      <stop offset="55%" stop-color="#15181E" />
      <stop offset="100%" stop-color="#0D0F12" />
    </linearGradient>
    <linearGradient id="st250-border" gradientUnits="userSpaceOnUse" x1="16" y1="16" x2="496" y2="496">
      <stop offset="0%" stop-color="#F3E5AB" stop-opacity="0.86" />
      <stop offset="50%" stop-color="#D4AF37" stop-opacity="0.68" />
      <stop offset="100%" stop-color="#A67C1E" stop-opacity="0.76" />
    </linearGradient>
    <radialGradient id="st250-halo" gradientUnits="userSpaceOnUse" cx="256" cy="236" r="150">
      <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.2" />
      <stop offset="68%" stop-color="#D4AF37" stop-opacity="0.04" />
      <stop offset="100%" stop-color="#D4AF37" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="st250-gold" gradientUnits="userSpaceOnUse" x1="96" y1="90" x2="416" y2="430">
      <stop offset="0%" stop-color="#F3E5AB" />
      <stop offset="45%" stop-color="#E4C668" />
      <stop offset="100%" stop-color="#D4AF37" />
    </linearGradient>
    <linearGradient id="st250-gold-soft" gradientUnits="userSpaceOnUse" x1="110" y1="110" x2="400" y2="420">
      <stop offset="0%" stop-color="#F3E5AB" stop-opacity="0.8" />
      <stop offset="100%" stop-color="#D4AF37" stop-opacity="0.6" />
    </linearGradient>
    <linearGradient id="st250-gold-faint" gradientUnits="userSpaceOnUse" x1="120" y1="110" x2="392" y2="260">
      <stop offset="0%" stop-color="#F3E5AB" stop-opacity="0.5" />
      <stop offset="100%" stop-color="#D4AF37" stop-opacity="0.28" />
    </linearGradient>
    <linearGradient id="st250-page-fill" gradientUnits="userSpaceOnUse" x1="256" y1="232" x2="256" y2="422">
      <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.13" />
      <stop offset="100%" stop-color="#15181E" stop-opacity="0.04" />
    </linearGradient>
  `;

  if (maskable) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"${sizeAttrs} role="img" aria-label="English for Theology ST250">
  <defs>${sharedGradients}</defs>
  <rect width="512" height="512" fill="url(#st250-bg)" />
  <g transform="translate(56 56) scale(0.78125)">
    ${innerArtwork}
  </g>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"${sizeAttrs} role="img" aria-label="English for Theology ST250">
  <defs>${sharedGradients}</defs>
  <!-- Obsidian rounded-square badge with subtle antique gold hairline border -->
  <rect x="10" y="10" width="492" height="492" rx="108" fill="url(#st250-bg)" stroke="url(#st250-border)" stroke-width="10" />
  <!-- Delicate inner manuscript frame hairline -->
  <rect x="28" y="28" width="456" height="456" rx="92" fill="none" stroke="#D4AF37" stroke-opacity="0.16" stroke-width="3" />
  ${innerArtwork}
</svg>`;
}

/**
 * Encodes an SVG string into a clean UTF-8 data URI suitable for
 * <link rel="icon" type="image/svg+xml"> and Image.src.
 */
export function svgToDataUri(svg: string): string {
  const compact = svg.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(compact)}`;
}

/**
 * Builds the Web App Manifest JSON string pointing to the generated PNG data URIs
 * with compliant PWA metadata (id, short_name <= 12 chars, separate any & maskable icons).
 */
export function buildDynamicManifestJson(icons: {
  png192: string;
  png512: string;
  maskable512: string;
}): string {
  return JSON.stringify({
    id: '/',
    name: 'English for Theology — ST250',
    short_name: 'Theology',
    description:
      'Interactive bilingual English-Arabic study companion for ST250 English for Theology with flashcards, pronunciation, quizzes, and smart memorization.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    theme_color: '#15181E',
    background_color: '#0D0F12',
    icons: [
      {
        src: icons.png192,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: icons.png512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: icons.maskable512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  });
}

/**
 * Renders the brand emblem SVG onto an offscreen HTML5 <canvas> and returns
 * a crisp PNG data URI (e.g. 512x512 or 192x192).
 */
export function renderBrandIconPngDataUri(
  size = 512,
  options: { maskable?: boolean } = {}
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Canvas rendering requires a browser DOM.'));
      return;
    }

    const svg = buildBrandEmblemSvg({ maskable: options.maskable, size });
    const svgUri = svgToDataUri(svg);
    const img = new Image();
    img.width = size;
    img.height = size;

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('2D canvas context unavailable.'));
          return;
        }
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      reject(new Error('Failed to rasterize SVG brand emblem to canvas.'));
    };

    img.src = svgUri;
  });
}

function upsertHeadLink(
  selector: string,
  attributes: Record<string, string>
): HTMLLinkElement {
  let link = document.head.querySelector<HTMLLinkElement>(selector);
  if (!link) {
    link = document.createElement('link');
    document.head.appendChild(link);
  }
  for (const [key, value] of Object.entries(attributes)) {
    link.setAttribute(key, value);
  }
  return link;
}

/**
 * Dynamically injects:
 * 1. The SVG data-URI browser favicon (<link rel="icon" type="image/svg+xml">)
 * 2. Crisp offscreen-canvas 512x512 PNG data URI into <link rel="apple-touch-icon">
 * 3. Crisp PNG data URIs (192x192, 512x512, maskable 512x512) into <link rel="manifest">
 */
export async function applyDynamicBrandIcons(): Promise<void> {
  if (typeof document === 'undefined') return;

  // 1. Immediately inject exact SVG data-URI favicon
  const faviconSvgUri = svgToDataUri(buildBrandEmblemSvg({ maskable: false }));
  upsertHeadLink('link[rel="icon"]', {
    rel: 'icon',
    type: 'image/svg+xml',
    href: faviconSvgUri,
  });

  // 2. Render crisp PNGs via offscreen HTML5 <canvas> and bind apple-touch-icon + manifest
  try {
    const [png512, png192, maskable512] = await Promise.all([
      renderBrandIconPngDataUri(512, { maskable: false }),
      renderBrandIconPngDataUri(192, { maskable: false }),
      renderBrandIconPngDataUri(512, { maskable: true }),
    ]);

    upsertHeadLink('link[rel="apple-touch-icon"]', {
      rel: 'apple-touch-icon',
      sizes: '512x512',
      href: png512,
    });

    const manifestJson = buildDynamicManifestJson({
      png192,
      png512,
      maskable512,
    });
    const manifestHref = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(manifestJson)}`;
    upsertHeadLink('link[rel="manifest"]', {
      rel: 'manifest',
      href: manifestHref,
    });
  } catch {
    // Keep static /apple-touch-icon.png and /manifest.webmanifest fallback intact
  }
}
