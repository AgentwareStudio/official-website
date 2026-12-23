import type { APIRoute } from 'astro';
import { courseResponse } from '../../../course/markdown';

export const prerender = false;
export const GET: APIRoute = () => courseResponse('en');
