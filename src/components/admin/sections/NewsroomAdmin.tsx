import { useState } from 'react';
import {
  useNewsroomPosts,
  useCreateNewsroomPost,
  useLocales,
  useProducts,
  type ProductRecord,
} from '../../../api/hooks';
import type { NewsroomListParams } from '../../../api/newsroomQuery';
import type { NewsroomPost, NewsroomProductRef } from '../../../data/newsroom';
import { apiFetch } from '../../../api/client';
import { Button } from '@oxy.so/bloom/button';
import { Switch } from '@oxy.so/bloom/switch';
import { Checkbox } from '@oxy.so/bloom/checkbox';
import { Badge } from '@oxy.so/bloom/badge';
import { Pagination } from '@oxy.so/bloom/pagination';
import {
  SegmentedControl,
  SegmentedControlItem,
  SegmentedControlItemText,
} from '@oxy.so/bloom/segmented-control';
import { Label } from '@oxy.so/bloom/label';
import ConfirmDialog from '../ConfirmDialog';
import { useConfirmAction } from '../useConfirmAction';
import LocaleSwitcher from '../LocaleSwitcher';
import { TranslationFields } from '../TranslationEditor';
import MediaPicker from '../MediaPicker';
import { NEWSROOM_THEME_PRESETS } from '../../../lib/newsroom-theme';
import OptionSelect from '../../ui/OptionSelect';
import { AdminField } from '../AdminField';
import NewsroomPreviewButton from '../NewsroomPreviewButton';

type StatusFilter = NonNullable<NewsroomListParams['status']>;

const PAGE_SIZE = 50;

const STATUS_FILTERS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Drafts' },
];

function productIdOf(ref: string | NewsroomProductRef): string {
  if (typeof ref === 'string') return ref;
  return ref._id;
}

function stripProductsForEditing(post: NewsroomPost): NewsroomPost {
  return {
    ...post,
    products: (post.products ?? []).map(productIdOf).filter(Boolean),
  };
}

export default function NewsroomAdmin() {
  // The API lists published posts unless an admin asks for a status, so the
  // list must always say which one it wants; `all` is every status.
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const { data, error, isPending, refetch } = useNewsroomPosts<NewsroomPost>({
    limit: PAGE_SIZE,
    page,
    status: statusFilter,
  });
  const { data: locales } = useLocales();
  const { data: productsData } = useProducts();
  const createPost = useCreateNewsroomPost();
  const [editing, setEditing] = useState<NewsroomPost | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeLocale, setActiveLocale] = useState('');
  const [translatingPost, setTranslatingPost] = useState<NewsroomPost | null>(null);

  const defaultLocale = locales?.find((l) => l.isDefault)?.code ?? 'en';
  const posts = data?.posts ?? [];
  const total = data?.total ?? 0;
  const products = productsData ?? [];
  const isDefault = !activeLocale || activeLocale === defaultLocale;

  const emptyPost = (): NewsroomPost => ({
    title: '',
    slug: '',
    resume: '',
    content: '',
    tags: [],
    categories: ['General'],
    products: [],
    featured: false,
    themePreset: NEWSROOM_THEME_PRESETS[posts.length % NEWSROOM_THEME_PRESETS.length] ?? 'oxy',
    status: 'published',
    oxyUserId: '',
    publishedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const toggleProduct = (product: ProductRecord) => {
    if (!editing || !product._id) return;
    const current = (editing.products ?? []).map(productIdOf);
    const next = current.includes(product._id)
      ? current.filter((id) => id !== product._id)
      : [...current, product._id];
    setEditing({ ...editing, products: next });
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    const payload: NewsroomPost = {
      ...editing,
      products: (editing.products ?? []).map(productIdOf).filter(Boolean),
    };
    if (payload._id) {
      await apiFetch(`/newsroom/${payload.slug}`, { method: 'PUT', body: JSON.stringify(payload) });
    } else {
      await createPost.mutateAsync(payload);
    }
    await refetch();
    setSaving(false);
    setEditing(null);
  };

  const deleteAction = useConfirmAction<NewsroomPost>({
    onConfirm: async (post) => {
      await apiFetch(`/newsroom/${post.slug}`, { method: 'DELETE' });
      await refetch();
    },
  });

  if (editing) {
    const selectedProductIds = new Set((editing.products ?? []).map(productIdOf));
    return (
      <div>
        <div className="mb-4">
          <Button appearance="subtle" onPress={() => setEditing(null)}>
            &larr; Back to list
          </Button>
        </div>
        <h2 className="text-xl font-semibold text-foreground">
          {editing._id ? 'Edit Post' : 'New Post'}
        </h2>

        <div className="mt-6 flex flex-col gap-4">
          <AdminField
            label="Title"
            value={editing.title}
            onChange={(v) =>
              setEditing({
                ...editing,
                title: v,
                ...(!editing._id
                  ? {
                      slug: v
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/-+$/, ''),
                    }
                  : {}),
              })
            }
          />
          <AdminField
            label="Slug"
            value={editing.slug}
            onChange={(v) => setEditing({ ...editing, slug: v })}
          />
          <AdminField
            label="Resume"
            value={editing.resume}
            onChange={(v) => setEditing({ ...editing, resume: v })}
            textarea
          />
          <AdminField
            label="Content (Markdown)"
            value={editing.content}
            onChange={(v) => setEditing({ ...editing, content: v })}
            textarea
            rows={12}
          />
          <MediaPicker
            value={editing.coverImage}
            onChange={(id) => setEditing({ ...editing, coverImage: id || '' })}
            label="Cover Image"
            folder="newsroom"
            accept="image/*"
          />
          <AdminField
            label="Categories (comma-separated)"
            value={(editing.categories ?? []).join(', ')}
            onChange={(v) =>
              setEditing({
                ...editing,
                categories: v
                  .split(',')
                  .map((c: string) => c.trim())
                  .filter(Boolean),
              })
            }
          />
          <AdminField
            label="Tags (comma-separated)"
            value={(editing.tags ?? []).join(', ')}
            onChange={(v) =>
              setEditing({
                ...editing,
                tags: v
                  .split(',')
                  .map((t: string) => t.trim())
                  .filter(Boolean),
              })
            }
          />

          <div className="flex flex-col gap-1.5">
            <Label>Bloom recipe</Label>
            <OptionSelect
              label="Bloom recipe"
              value={editing.themePreset ?? 'oxy'}
              onValueChange={(value) => setEditing({ ...editing, themePreset: value })}
              options={NEWSROOM_THEME_PRESETS.map((preset) => ({ value: preset, label: preset }))}
            />
            <p className="text-xs text-muted-foreground">
              Each post keeps its own Bloom recipe across cards and article pages.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Products</Label>
            <p className="text-xs text-muted-foreground">
              Select which products this post belongs to (e.g. Homiio Tips).
            </p>
            <div className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-border p-3">
              {products.length === 0 ? (
                <p className="text-sm text-muted-foreground">No products available.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {products.map((product) => {
                    if (!product._id) return null;
                    const checked = selectedProductIds.has(product._id);
                    return (
                      <div key={product._id} className="flex items-center gap-2">
                        <Checkbox
                          label={product.name}
                          checked={checked}
                          onCheckedChange={() => toggleProduct(product)}
                        />
                        <span className="font-mono text-xs text-muted-foreground">
                          {product.productId}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch
                checked={editing.featured}
                onCheckedChange={(val) => setEditing({ ...editing, featured: val })}
              />
              <Label>Featured</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={editing.status === 'published'}
                onCheckedChange={(val) =>
                  setEditing({ ...editing, status: val ? 'published' : 'draft' })
                }
              />
              <Label>{editing.status === 'published' ? 'Published' : 'Draft'}</Label>
            </div>
          </div>

          <div className="mt-4 border-t border-border pt-4">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">SEO</h3>
            <div className="flex flex-col gap-4">
              <AdminField
                label="Meta Title (optional)"
                value={editing.metaTitle ?? ''}
                onChange={(v) => setEditing({ ...editing, metaTitle: v })}
              />
              <AdminField
                label="Meta Description (optional)"
                value={editing.metaDescription ?? ''}
                onChange={(v) => setEditing({ ...editing, metaDescription: v })}
                textarea
              />
              <MediaPicker
                value={editing.ogImage}
                onChange={(id) => setEditing({ ...editing, ogImage: id || '' })}
                label="OG Image"
                folder="newsroom"
                accept="image/*"
              />
            </div>
          </div>

          <div className="mt-2 flex gap-3">
            <Button appearance="solid" tone="accent" onPress={save} disabled={saving}>
              {saving ? 'Saving...' : editing._id ? 'Update' : 'Publish'}
            </Button>
            <Button appearance="outline" tone="neutral" onPress={() => setEditing(null)}>
              Cancel
            </Button>
            {editing._id && editing.slug && (
              <NewsroomPreviewButton slug={editing.slug} appearance="outline" />
            )}
          </div>
          {editing._id && (
            <p className="text-xs text-muted-foreground">
              Preview opens the saved version in a new tab, visible only to site admins. Save first
              to see your latest changes.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (translatingPost && !isDefault) {
    return (
      <div>
        <div className="mb-4">
          <Button appearance="subtle" onPress={() => setTranslatingPost(null)}>
            &larr; Back
          </Button>
        </div>
        <h2 className="text-xl font-semibold text-foreground">
          Translate: {translatingPost.title}
        </h2>
        <div className="mt-4">
          <LocaleSwitcher activeLocale={activeLocale} onLocaleChange={setActiveLocale} />
        </div>
        <div className="mt-6">
          <TranslationFields
            collection="newsroom"
            documentId={translatingPost._id ?? ''}
            locale={activeLocale}
            originalFields={translatingPost}
            translatableFields={[
              { key: 'title', label: 'Title', type: 'text' },
              { key: 'resume', label: 'Resume', type: 'textarea' },
              { key: 'description', label: 'Description', type: 'textarea' },
              { key: 'content', label: 'Content (Markdown)', type: 'textarea' },
              { key: 'imageAlt', label: 'Image alt', type: 'text' },
            ]}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-foreground">Newsroom</h2>
          <p className="mt-1 text-sm text-muted-foreground">{total} posts</p>
        </div>
        {isDefault && (
          <Button appearance="solid" tone="accent" onPress={() => setEditing(emptyPost())}>
            New post
          </Button>
        )}
      </div>

      <div className="mt-4">
        <LocaleSwitcher activeLocale={activeLocale} onLocaleChange={setActiveLocale} />
      </div>

      <SegmentedControl
        label="Status"
        type="radio"
        value={statusFilter}
        onValueChange={(next) => {
          setStatusFilter(next as StatusFilter);
          setPage(1);
        }}
        style={{ marginTop: 16, alignSelf: 'flex-start' }}
      >
        {STATUS_FILTERS.map((filter) => (
          <SegmentedControlItem key={filter.value} value={filter.value}>
            <SegmentedControlItemText>{filter.label}</SegmentedControlItemText>
          </SegmentedControlItem>
        ))}
      </SegmentedControl>

      <div className="mt-6 flex flex-col gap-2">
        {posts.map((post) => (
          <div
            key={post._id}
            className="flex items-center justify-between rounded-lg border border-border px-4 py-3 transition-colors hover:bg-muted/50"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-medium text-foreground">{post.title}</span>
                {post.featured && <Badge tone="accent" content="Featured" />}
                {post.status === 'draft' && <Badge tone="warning" content="Draft" />}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {new Date(post.publishedAt).toLocaleDateString()}
                {(post.products ?? []).length > 0 && (
                  <span>
                    {' · '}
                    {(post.products ?? [])
                      .map((p) => (typeof p === 'object' ? p.name : null))
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isDefault ? (
                <>
                  <NewsroomPreviewButton slug={post.slug} />
                  <Button
                    appearance="subtle"
                    onPress={() => setEditing(stripProductsForEditing(post))}
                  >
                    Edit
                  </Button>
                  <Button appearance="subtle" onPress={() => deleteAction.request(post)}>
                    Delete
                  </Button>
                </>
              ) : (
                <Button appearance="subtle" onPress={() => setTranslatingPost(post)}>
                  Translate
                </Button>
              )}
            </div>
          </div>
        ))}
        {isPending && <p className="py-8 text-center text-sm text-muted-foreground">Loading...</p>}
        {error && <p className="py-8 text-center text-sm text-error-text">Could not load posts.</p>}
        {!isPending && !error && posts.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {statusFilter === 'draft'
              ? 'No drafts.'
              : statusFilter === 'published'
                ? 'No published posts.'
                : 'No posts yet.'}
          </p>
        )}
      </div>

      {data && data.pages > 1 && (
        <Pagination
          page={page}
          totalPages={data.pages}
          onChange={setPage}
          style={{ marginTop: 24 }}
        />
      )}

      <ConfirmDialog
        control={deleteAction.control}
        title={deleteAction.target ? `Delete “${deleteAction.target.title}”?` : 'Delete this post?'}
        description="This permanently removes the newsroom post. This cannot be undone."
        confirmLabel="Delete"
        tone="danger"
        busy={deleteAction.busy}
        error={deleteAction.error}
        onConfirm={deleteAction.confirm}
      />
    </div>
  );
}
