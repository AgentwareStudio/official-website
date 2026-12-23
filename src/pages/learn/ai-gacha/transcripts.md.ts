import type { APIRoute } from 'astro';
import { transcriptsResponse } from '../../../course/markdown';

export const prerender = false;
export const GET: APIRoute = () => transcriptsResponse('en');
