import * as React from "react";
import { go } from "./router";
type Props = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string | { pathname: string }; prefetch?: boolean; replace?: boolean; scroll?: boolean };
const Link = React.forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, replace, scroll: _s, onClick, ...rest }, ref) {
  const h = typeof href === "string" ? href : href.pathname;
  const external = /^https?:|^mailto:/.test(h);
  return <a ref={ref} href={external ? h : "#" + h} {...rest} onClick={(e) => {
    onClick?.(e);
    if (external || e.defaultPrevented || e.metaKey || e.ctrlKey || rest.target) return;
    e.preventDefault(); go(h, replace);
  }} />;
});
export default Link;
