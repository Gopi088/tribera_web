import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import fontCss from '../assets/styles/v9/fonts.css?raw';
import manifest from '../../public/fonts/v9/manifest.json';

type Face = (typeof manifest.faces)[number];
const latinFace = (family: string, style = 'normal') => {
  const face = manifest.faces.find(
    (face) => face.family === family && face.style === style && face.weight === 400 && face.subset === 'latin'
  );
  if (!face) throw new Error(`Missing Latin font face: ${family} ${style}`);
  return face;
};
const embed = (css: string, face: Face) => {
  const source = `url('/fonts/v9/${face.file}')`;
  if (css.split(source).length < 2) throw new Error(`Expected CSS source for ${face.file}`);
  const bytes = readFileSync(resolve('public/fonts/v9', face.file));
  return css.replaceAll(source, `url('data:font/woff2;base64,${bytes.toString('base64')}')`);
};

const italic = latinFace('Fraunces', 'italic');
const italicRules = [...fontCss.matchAll(/@font-face\s*\{[^}]+\}/g)].filter((match) => match[0].includes(italic.file));
if (italicRules.length !== 2) throw new Error('Expected both Fraunces Latin italic weights.');
export const onDemandItalicFontCss = italicRules.map((rule) => rule[0]).join('\n');

// Keep one Latin italic source per page: embedding and warming a second source
// makes FontFaceSet.load request both the embedded and external binaries.
const normalFontCss = italicRules.reduce((css, rule) => css.replace(rule[0], ''), fontCss);

// These three families render in every page's heading, copy and eyebrow.
export const baseFontCss = ['Inter Tight', 'Fraunces', 'JetBrains Mono'].reduce(
  (css, family) => embed(css, latinFace(family)),
  normalFontCss
);

// Override only the Latin italic face on templates whose hero uses it.
// Other pages receive the ordinary on-demand italic rules in their head.
export const heroItalicFontCss = embed(onDemandItalicFontCss, italic).replaceAll(
  'font-display: swap;',
  'font-display: block;'
);

export const baseFontVersion = createHash('sha256').update(baseFontCss).digest('hex').slice(0, 12);
export const italicFontVersion = createHash('sha256').update(heroItalicFontCss).digest('hex').slice(0, 12);
