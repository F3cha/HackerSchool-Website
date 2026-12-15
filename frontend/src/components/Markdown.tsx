import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

// GitHub-style Markdown (tables, task lists, bare links); a single line break stays a line break
const REMARK_PLUGINS = [remarkGfm, remarkBreaks];

/** Every heading gets an id to link to. The prefix keeps a member's heading from taking an id the page itself uses. */
export const HEADING_PREFIX = "section-";

const isOwn = (url: string | undefined) => !!url && /^\/(?!\/)/.test(url);

const COMPONENTS: Components = {
  // The post title is the page's main heading, so headings in the text start one level below it
  h1: ({ node: _, ...props }) => <h2 {...props} />,
  h2: ({ node: _, ...props }) => <h3 {...props} />,
  h3: ({ node: _, ...props }) => <h4 {...props} />,
  h4: ({ node: _, ...props }) => <h5 {...props} />,
  h5: ({ node: _, ...props }) => <h6 {...props} />,
  a: ({ node: _, href, ...props }) => {
    // "#parts-list" links to that heading; footnotes already carry their own prefix
    if (href?.startsWith("#")) return <a href={href.startsWith("#user-content-") ? href : `#${HEADING_PREFIX}${href.slice(1)}`} {...props} />;
    return isOwn(href) ? <a href={href} {...props} /> : <a href={href} target="_blank" rel="noreferrer" {...props} />;
  },
  // Only our own images load: one from another site would send every reader's IP address there, so just its description shows
  img: ({ src, alt }) => (isOwn(src) ? <img src={src} alt={alt ?? ""} loading="lazy" /> : <em>{alt}</em>),
  // Wide tables scroll on their own instead of stretching the page
  table: ({ node: _, ...props }) => (
    <div className="overflow-x-auto">
      <table {...props} />
    </div>
  ),
};

/** Text written by members, as Markdown. Raw HTML is not rendered, and unsafe links (javascript:) are dropped. */
export default function Markdown({ children }: { children: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={[[rehypeSlug, { prefix: HEADING_PREFIX }], rehypeHighlight]} components={COMPONENTS}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
