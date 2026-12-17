import ProfileProvider from '@/components/profile/ProfileProvider';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { translate } from '@/lib/i18n';
import { EMPTY_PROFILE } from '@/lib/profile/types';
import { planningTools } from '@/lib/navigation';
import { legalCopy } from '@/lib/legal/copy';
const state = vi.hoisted(() => ({ language: 'tr' as 'tr' | 'en' }));
vi.mock('@/lib/i18n/client', () => ({ useLanguage: () => ({ language: state.language, t: (key: string, params?: Record<string, string | number>) => translate(state.language, key, params) }) }));

import Home from '@/app/(app)/page';

it.each(['tr', 'en'] as const)('keeps all planning tools accessible on the redesigned %s home without the legal banner', language => {
  state.language = language;
  const html = renderToStaticMarkup(<ProfileProvider initialProfile={EMPTY_PROFILE}><Home /></ProfileProvider>);
  for (const tool of planningTools) expect(html).toContain(`href="${tool.href}"`);
  expect(html).toContain(translate(language, 'home.welcome'));
  expect(html).toContain(translate(language, 'home.emptyPrograms'));
  expect(html).toContain(translate(language, 'profile.complete'));
  expect(html).not.toContain('home.');
  expect(html).not.toContain(legalCopy[language].notices.planner);
  expect(html).not.toContain(translate(language, 'home.localWorkspace'));
  expect(html.match(/<h1\b/g)).toHaveLength(1);
});

it.each(['tr', 'en'] as const)('personalizes the %s dashboard and keeps review warnings visible', language => {
  state.language = language;
  const profile = {
    ...EMPTY_PROFILE, name: 'Ada', surname: 'Yılmaz',
    programEnrollments: [{
      id: 'main', type: 'main' as const, facultyId: '1', facultyName: 'F',
      educationLevel: 'undergraduate' as const, planType: 'undergraduate' as const,
      programCode: 'BLG', programName: 'Bilgisayar Mühendisliği', programNameEn: 'Computer Engineering',
      curriculumPlanId: 1, curriculumPlanName: '2025', selectionRequiresReview: true,
    }],
  };
  const html = renderToStaticMarkup(<ProfileProvider initialProfile={profile}><Home /></ProfileProvider>);
  expect(html).toContain(translate(language, 'home.greeting', { name: 'Ada' }));
  expect(html).toContain(translate(language, 'home.startPlanning'));
  expect(html).toContain(language === 'en' ? 'Computer Engineering' : 'Bilgisayar Mühendisliği');
  expect(html).toContain(translate(language, 'academicPrograms.selectionReview'));
  expect(html).not.toContain(translate(language, 'home.emptyPrograms'));
});
