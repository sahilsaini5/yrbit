import type { MetadataRoute } from 'next';

/** Posters are welcome in search results; the raw API isn't (and crawling it would spend GitHub quota). */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' } };
}
