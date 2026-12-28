import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('ships the bilingual guide and matching FAQ in the HTML before React mounts', () => {
  const url = 'https://xixihhhh.github.io/thumblab/';
  for (const path of ['index.html', 'docs/index.html']) {
    const html = readFileSync(path, 'utf8');
    const body = html.split('<body>')[1]!.split('</body>')[0]!.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    const copy = body.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
    expect(copy.replace(/\s/g, '').length).toBeGreaterThanOrEqual(900);
    expect(body).toContain('<h1>');
    expect(body).toContain('lang="zh-CN"');
    expect(body).toContain('lang="en"');
    expect(html).toContain('rel="canonical" href="' + url + '"');
    expect(html).toContain('property="og:url" content="' + url + '"');
    const data = Array.from(
      html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
      (match) => JSON.parse(match[1]!)
    );
    expect(data.find((item) => item['@type'] === 'SoftwareApplication')?.url).toBe(url);
    const faq = data.find((item) => item['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(8);
    for (const q of faq.mainEntity) {
      expect(q['@type']).toBe('Question');
      expect(q.acceptedAnswer['@type']).toBe('Answer');
      expect(copy).toContain(q.name);
      expect(copy).toContain(q.acceptedAnswer.text);
    }
    expect(copy).toContain('do not predict impressions');
    expect(copy).toContain('不能预测真实曝光量或点击率');
    expect(copy).toContain('WebP');
    expect(copy).toContain('AVIF');
  }
});
