import type { APIRoute } from 'astro';
import { courseLocale } from '../../../../course';
import { courseResponse } from '../../../../course/markdown';

export const prerender = false;
export const GET: APIRoute = ({ params }) => courseResponse(courseLocale(params.locale));
