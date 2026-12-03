import type { ReactNode } from "react";

/**
 * Drop-in for react-helmet's <Helmet>. React 19 hoists <title>, <meta> and <link> rendered anywhere into <head>,
 * so the wrapper only needs to render its children.
 */
export function Helmet({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
