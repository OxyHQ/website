import { useState } from 'react';
import { RiArrowRightUpLine } from '@oxy.so/bloom/icons/RiArrowRightUpLine';
import { useTeamMembers } from '../api/hooks';
import { CompanyOpening, FounderQuote } from '../components/company/CompanyStory';
import PageShell from '../components/layout/PageShell';
import FaqSection, { FAQ_SURFACE } from '../components/sections/FaqSection';
import { ResourceLinks } from '../components/sections/ResourceLinksSection';
import { keepUpToDateCards } from '../data/content';
import { useTranslation } from '../lib/i18n';

type Member = NonNullable<ReturnType<typeof useTeamMembers>['data']>[number];

function MemberPhoto({ member }: { member: Member }) {
  const [failed, setFailed] = useState('');
  const initials = member.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('');
  return (
    <span
      className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-background text-xl font-medium text-primary-text sm:size-20"
      aria-hidden
    >
      {member.avatar && failed !== member.avatar ? (
        <img
          src={member.avatar}
          alt=""
          width={80}
          height={80}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          onError={() => setFailed(member.avatar)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

function Profile({ member }: { member: Member }) {
  const channels = [
    ['LinkedIn', member.socials?.linkedin],
    ['GitHub', member.socials?.github],
    ['X', member.socials?.twitter],
    ['Website', member.socials?.website],
  ] as const;
  return (
    <li className="flex gap-4 sm:gap-6">
      <MemberPhoto member={member} />
      <div className="min-w-0">
        <h3 className="text-heading-responsive-sm text-balance">{member.name}</h3>
        {member.role && <p className="mt-1 text-muted-foreground">{member.role}</p>}
        {member.bio && <p className="mt-3 max-w-prose text-pretty text-body-lg">{member.bio}</p>}
        <div className="flex flex-wrap gap-x-4">
          {channels.map(
            ([label, href]) =>
              href &&
              /^https?:\/\//i.test(href) && (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="company-link text-sm text-primary-text"
                >
                  {label}
                  <span className="sr-only">, {member.name}</span>
                  <RiArrowRightUpLine width={16} height={16} aria-hidden fill="currentColor" />
                </a>
              ),
          )}
        </div>
      </div>
    </li>
  );
}

function TeamDirectory() {
  const { data: members, isPending, isError, refetch } = useTeamMembers();
  const { t } = useTranslation();

  if (isPending)
    return (
      <p className="container py-8 text-muted-foreground" role="status">
        {t('common.loading')}
      </p>
    );
  if (isError && !members) {
    return (
      <div className="container flex flex-wrap items-center gap-5 py-8">
        <p role="alert">We couldn’t load the team directory.</p>
        <button type="button" className="oxy-link" onClick={() => void refetch()}>
          {t('common.tryAgain')}
        </button>
      </div>
    );
  }
  // The directory is optional. The founder interview and ways to follow the
  // work remain available when there are no published staff profiles.
  if (!members?.length) return null;

  const groups = new Map<string, Member[]>();
  for (const member of members) {
    const name = member.department?.trim() || t('company.teamHeading');
    const department = groups.get(name) ?? [];
    department.push(member);
    groups.set(name, department);
  }
  return (
    <div className="bg-surface">
      <div className="container space-y-16 py-(--story-space)">
        {Array.from(groups, ([department, people]) => (
          <section key={department}>
            <h2 className="text-heading-responsive-lg text-pretty">{department}</h2>
            <ul className="mt-(--oxy-action-gap) grid gap-(--story-gap) lg:grid-cols-2">
              {people.map((member) => (
                <Profile key={member._id} member={member} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function TeamPage() {
  const { t } = useTranslation();
  const links = keepUpToDateCards.map(({ id, href }) => ({
    href,
    label: id === 'blog' ? t('company.latestNews') : t(`keepUpToDate.cards.${id}.title`),
    external: href.startsWith('https://'),
  }));
  return (
    <PageShell
      seo={{
        title: 'Team',
        description:
          'The people building Oxy across engineering, design, community and operations.',
        canonicalPath: '/company/team',
      }}
      mainClassName="company-story"
      hideFooterDivider
    >
      <CompanyOpening
        title={t('home.buildLinkTeam')}
        introduction={t('company.openRolesSubheading')}
        shape="heart"
        links={[
          {
            label: t('company.viewOpenRoles'),
            to: '/company/careers/#open-positions',
            shape: 'spark',
          },
          { label: t('nav.foundingCharter'), to: '/transparency/charter/', shape: 'book' },
        ]}
      />
      <TeamDirectory />
      <FounderQuote team />
      <FaqSection
        title={t('keepUpToDate.heading')}
        description={t('keepUpToDate.subheading')}
        className={`company-resources-theme ${FAQ_SURFACE}`}
        groups={[{ content: <ResourceLinks links={links} /> }]}
      />
    </PageShell>
  );
}
