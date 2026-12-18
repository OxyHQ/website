import { RiArrowRightLine } from '@oxy.so/bloom/icons/RiArrowRightLine';
import { useNewsroomPosts } from '../../api/hooks';
import { useTranslation } from '../../lib/i18n';
import { Link } from '../../lib/navigation';
import { NewsImage, NewsMeta, NewsroomArticleLink } from '../newsroom/NewsCardTile';
import PressStrip from '../press/PressStrip';

/** Coverage is static, even if there are no posts or the newsroom is offline. */
export default function HomeUpdates() {
  const { t } = useTranslation();
  const { data } = useNewsroomPosts({ limit: 3 });
  const posts = data?.posts ?? [];
  return (
    <section className="container home-updates" aria-labelledby="home-updates-title">
      <div className="home-updates-heading">
        <h2 className="oxy-title" id="home-updates-title">
          {t('newsroom.recentNewsHeading')}
        </h2>
        <Link to="/newsroom/" className="home-story-link">
          {t('home.buildLinkNewsroom')}
          <RiArrowRightLine width={19} height={19} fill="currentColor" aria-hidden />
        </Link>
      </div>
      {posts.length > 0 && (
        <ul className="home-updates-list">
          {posts.map((article) => (
            <li key={article.slug}>
              <NewsroomArticleLink article={article} className="group home-update">
                <NewsImage
                  article={article}
                  sizes="(min-width: 1280px) 360px, (min-width: 768px) 30vw, 26vw"
                  className="home-update-cover aspect-square"
                />
                <div>
                  <NewsMeta article={article} />
                  <h3 className="text-pretty text-card-title font-medium tracking-tight">
                    {article.title}
                  </h3>
                </div>
              </NewsroomArticleLink>
            </li>
          ))}
        </ul>
      )}
      <PressStrip />
    </section>
  );
}
