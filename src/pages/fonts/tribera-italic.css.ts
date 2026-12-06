import type { APIRoute } from 'astro';
import { heroItalicFontCss } from '../../utils/site-font-styles';

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(heroItalicFontCss, {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      'Cache-Control': import.meta.env.DEV ? 'no-store' : 'public, max-age=3600',
    },
  });
