import type { MouseEventHandler, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { internalRoute, isInternalHref } from "@/lib/seo";

const LINK_CLASS = "text-primary underline underline-offset-2 hover:text-primary/80";

type MdLinkProps = {
  href?: string;
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

/**
 * A link in post text. Our own pages go through the i18n `Link` (soft navigation, and a bare
 * "/players/x" keeps the reader's locale: /en/players/x on the English site); an internal anchor or
 * relative link stays a plain same-tab <a>; anything else opens a new tab, nofollow (user/agent content).
 */
export const MdLink = ({ href, children, onClick }: MdLinkProps) => {
  const route = internalRoute(href);
  if (route) {
    return (
      <Link href={route.href} locale={route.locale} className={LINK_CLASS} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      {...(isInternalHref(href) ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" })}
      className={LINK_CLASS}
      onClick={onClick}
    >
      {children}
    </a>
  );
};
