import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type NewsRow = {
  id?: string;
  href: string;
  label: ReactNode;
  title: ReactNode;
  description: string;
};

export default function NewsRows({ items }: { items: NewsRow[] }) {
  return <div className="news-list">
    {items.map(item => <article className="news-list-item" id={item.id ? `thong-bao-${item.id}` : undefined} key={item.href}>
      <Link href={item.href} aria-labelledby={item.id ? `tin-${item.id}-title` : undefined}>
        <div>
          <p className="news-row-label">{item.label}</p>
          <h3 id={item.id ? `tin-${item.id}-title` : undefined}>{item.title}</h3>
          {item.description && <p className="news-row-excerpt">{item.description}</p>}
        </div>
        <ArrowUpRight size={20} aria-hidden />
      </Link>
    </article>)}
  </div>;
}
