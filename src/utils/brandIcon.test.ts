import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBrandEmblemSvg,
  buildDynamicManifestJson,
  svgToDataUri,
} from './brandIcon.ts';

describe('brandIcon Sacred Manuscript & Antique Gold emblem', () => {
  it('generates standard rounded-square obsidian and antique gold SVG emblem', () => {
    const svg = buildBrandEmblemSvg({ maskable: false });
    assert.ok(svg.startsWith('<svg '), 'starts with svg root');
    assert.ok(svg.includes('viewBox="0 0 512 512"'), 'uses 512x512 viewBox');
    assert.ok(svg.includes('#15181E'), 'uses obsidian badge background');
    assert.ok(svg.includes('#F3E5AB'), 'uses warm antique gold highlight');
    assert.ok(svg.includes('#D4AF37'), 'uses antique gold accent');
    assert.ok(svg.includes('rx="108"'), 'includes rounded-square corners');
  });

  it('generates full-bleed maskable SVG with safe-zone inset', () => {
    const svg = buildBrandEmblemSvg({ maskable: true, size: 512 });
    assert.ok(svg.includes('width="512" height="512"'), 'applies explicit dimensions');
    assert.ok(svg.includes('scale(0.78125)'), 'insets artwork inside Android maskable safe zone');
    assert.ok(!svg.includes('rx="108"'), 'uses full-bleed square for maskable icons');
  });

  it('encodes SVG into a valid UTF-8 data URI for browser favicons', () => {
    const uri = svgToDataUri(buildBrandEmblemSvg());
    assert.ok(uri.startsWith('data:image/svg+xml;charset=utf-8,'));
    const decoded = decodeURIComponent(uri.slice('data:image/svg+xml;charset=utf-8,'.length));
    assert.ok(decoded.startsWith('<svg '));
    assert.ok(decoded.endsWith('</svg>'));
  });

  it('builds a compliant PWA manifest JSON with separate any and maskable PNG icons', () => {
    const raw = buildDynamicManifestJson({
      png192: 'data:image/png;base64,AAA192',
      png512: 'data:image/png;base64,AAA512',
      maskable512: 'data:image/png;base64,AAAMASK',
    });
    const manifest = JSON.parse(raw) as {
      id: string;
      short_name: string;
      display: string;
      theme_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
    };

    assert.equal(manifest.id, '/');
    assert.ok(manifest.short_name.length <= 12);
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.theme_color, '#15181E');
    assert.equal(manifest.icons.length, 3);
    assert.deepEqual(
      manifest.icons.map((i) => ({ sizes: i.sizes, purpose: i.purpose })),
      [
        { sizes: '192x192', purpose: 'any' },
        { sizes: '512x512', purpose: 'any' },
        { sizes: '512x512', purpose: 'maskable' },
      ]
    );
  });
});
