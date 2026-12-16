import { useMemo } from 'react';
import { ApiReferenceReact } from '@scalar/api-reference-react';
import { useTheme } from '@oxy.so/bloom/theme';
import type { OpenApiSpec } from './docsApiSpec';
import '../../styles/docs-api.css';

/** Only this route loads Scalar's runtime and styles. The Docs shell supplies the package rail. */
export default function DocsApiReference({ spec }: { spec: OpenApiSpec }) {
  const { isDark } = useTheme();
  const configuration = useMemo(
    () => ({
      content: spec,
      showSidebar: false,
      hideDarkModeToggle: true,
      forceDarkModeState: isDark ? ('dark' as const) : ('light' as const),
      withDefaultFonts: false,
      agent: { disabled: true },
    }),
    [spec, isDark],
  );
  return (
    <div className="docs-api">
      <ApiReferenceReact configuration={configuration} />
    </div>
  );
}
