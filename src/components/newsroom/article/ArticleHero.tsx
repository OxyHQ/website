import type { NewsroomPost } from '../../../data/newsroom';
import { useCurrentLocale } from '../../../lib/i18n';
import ArticleListenControl from './ArticleListenControl';
import ShareLinkButton from './ShareLinkButton';
import ArticleHeroFrame from './ArticleHeroFrame';

export default function ArticleHero({ post, url }: { post: NewsroomPost; url: string }) {
  const locale = useCurrentLocale();
  return (
    <ArticleHeroFrame post={post} locale={locale}>
      <ArticleListenControl
        title={post.title}
        resume={post.resume}
        content={post.content}
        locale={locale}
      />
      <ShareLinkButton url={url} />
    </ArticleHeroFrame>
  );
}
