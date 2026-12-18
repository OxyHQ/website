import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useNewsroomPosts } from '../../api/hooks';
import type { NewsroomPostSummary } from '../../data/newsroom';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import { NewsImage, NewsMeta, NewsroomArticleLink } from '../newsroom/NewsCardTile';
import PressStrip from '../press/PressStrip';
import './HomeUpdates.css';

function Story({ article, lead = false }: { article: NewsroomPostSummary; lead?: boolean }) {
  return (
    <NewsroomArticleLink
      article={article}
      ariaLabel={article.title}
      className={lead ? 'home-update home-update-lead' : 'home-update'}
    >
      <NewsImage
        article={article}
        sizes={lead ? '(min-width: 56rem) min(47vw, 37rem), 92vw' : 'min(25vw, 10rem)'}
        className="home-update-cover"
      />
      <div>
        <NewsMeta article={article} />
        <h3 dir="auto">{article.title}</h3>
      </div>
    </NewsroomArticleLink>
  );
}

export default function HomeUpdates() {
  const { t } = useTranslation();
  const { data } = useNewsroomPosts({ limit: 3 });
  const [lead, ...otherPosts] = data?.posts ?? [];
  return (
    <section
      id="home-news"
      className="container home-updates home-band"
      aria-labelledby="home-updates-title"
    >
      <div className="home-band-heading">
        <h2 className="home-heading" id="home-updates-title">
          {t('newsroom.recentNewsHeading')}
        </h2>
        <Link to="/newsroom/" className="home-story-link">
          {t('home.buildLinkNewsroom')}
          <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
        </Link>
      </div>
      <div className="home-updates-spread">
        {lead && <Story article={lead} lead />}
        <div className="home-updates-briefs">
          {otherPosts.map((article) => (
            <Story key={article.slug} article={article} />
          ))}
          <PressStrip />
        </div>
      </div>
    </section>
  );
}
