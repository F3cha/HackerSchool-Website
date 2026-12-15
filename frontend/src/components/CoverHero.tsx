/**
 * A picture behind the top of a page that fades into the background, like on a blog post or project.
 * Goes inside a `relative` container; leave room above the title (`pt-40 md:pt-56`) so it shows.
 */
export default function CoverHero({ src }: { src: string }) {
  return (
    // The mask fades the picture into the page; the dark layer keeps the title readable on bright pictures
    <div className="absolute inset-x-0 top-0 -z-10 h-[600px] [mask-image:linear-gradient(to_bottom,black_25%,transparent)]" aria-hidden>
      <img src={src} alt="" className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-page/30 to-page/85 to-60%" />
    </div>
  );
}
