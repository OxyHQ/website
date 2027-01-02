/** Shared route loaders so React.lazy and intent-based preloading hit one promise. */
export const loadNewsroomPage = () => import('../pages/NewsroomPage');
export const loadNewsroomPostPage = () => import('../pages/NewsroomPostPage');
/** The admin-only draft preview: the same module, so it adds no chunk of its own. */
export const loadNewsroomPostPreviewPage = () =>
  import('../pages/NewsroomPostPage').then((module) => ({
    default: module.NewsroomPostPreviewPage,
  }));

export function preloadNewsroomPostRoute(): Promise<unknown> {
  return loadNewsroomPostPage();
}
