import type { APIRoute } from 'astro';
import { baseFontCss } from '../../utils/site-font-styles';

export const prerender = true;

// A stable blocking resource avoids registering font faces again through Vite CSS modules.
export const GET: APIRoute = () =>
  new Response(baseFontCss, {
    headers: {
      'Content-Type': 'text/css; charset=utf-8',
      'Cache-Control': import.meta.env.DEV ? 'no-store' : 'public, max-age=3600',
    },
  });
