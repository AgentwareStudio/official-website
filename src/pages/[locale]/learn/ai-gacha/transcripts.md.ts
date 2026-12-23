import type { APIRoute } from 'astro';
import { courseLocale } from '../../../../course';
import { transcriptsResponse } from '../../../../course/markdown';

export const prerender = false;
export const GET: APIRoute = ({ params }) => transcriptsResponse(courseLocale(params.locale));
