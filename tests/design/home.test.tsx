import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { translate } from '@/lib/i18n';
import { EMPTY_PROFILE } from '@/lib/profile/types';
import { load } from 'cheerio';
import LegalFooter from '@/components/legal/LegalFooter';
import { legalCopy } from '@/lib/legal/copy';
const state = vi.hoisted(() => ({ language: 'tr' as 'tr' | 'en' }));
vi.mock('@/lib/i18n/client', () => ({ useLanguage: () => ({ language: state.language, t: (key: string) => translate(state.language, key) }) }));
vi.mock('@/components/profile/ProfileProvider', () => ({ useProfile: () => ({ profile: EMPTY_PROFILE }) }));
import Home from '@/app/(app)/page';

it.each(['tr', 'en'] as const)('keeps all planning tools accessible on the redesigned %s home without the legal banner', language => {
  state.language = language;
  const html = renderToStaticMarkup(createElement(Home));
  const $ = load(html + renderToStaticMarkup(createElement(LegalFooter)));
  const expected = [
    '/curriculum', '/semesters', '/semester-planner', '/generator',
    '/weekly-planner', '/graduation-calculator', '/graduation-plan',
  ];
  const footerTools = $('footer nav').filter((_, nav) =>
    $(nav).attr('aria-label') === translate(language, 'footer.planning')
  );
  for (const section of [$('section[aria-labelledby="planning-tools"]'), footerTools]) {
    expect(section.find('a').map((_, link) => $(link).attr('href')).get()).toEqual(expected);
  }
  expect(html).toContain(language === 'tr' ? 'Akademik hayatın.' : 'Your academic life.');
  expect(html).not.toContain(legalCopy[language].notices.planner);
  expect(html).not.toContain(translate(language, 'home.localWorkspace'));
  expect(html.match(/<h1\b/g)).toHaveLength(1);
});
