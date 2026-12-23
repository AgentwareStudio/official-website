import type { APIRoute } from 'astro';
import { episodeResponse } from '../../../../course/markdown';

export const prerender = false;
export const GET: APIRoute = ({ params }) => episodeResponse('en', params.episode);
