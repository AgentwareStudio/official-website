import type { APIRoute } from 'astro';
import { courseLocale } from '../../../../../course';
import { episodeResponse } from '../../../../../course/markdown';

export const prerender = false;
export const GET: APIRoute = ({ params }) => episodeResponse(courseLocale(params.locale), params.episode);
