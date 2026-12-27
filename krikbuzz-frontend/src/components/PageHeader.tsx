import type { ReactNode } from "react";
import { usePageTitle } from "../hooks/usePageTitle";

// The top of every page: what this page is, in plain words.
export function PageHeader({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  usePageTitle(title);
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <p>{intro}</p>
      {children}
    </header>
  );
}
