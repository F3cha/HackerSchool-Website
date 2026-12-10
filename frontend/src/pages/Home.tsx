import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import Carousel from "../components/Carousel";
import UpcomingEvents from "../components/UpcomingEvents";
import { site } from "../config/site";
import { useLanguage } from "../i18n/context";

// Photos from the old site's home carousel, resized to WebP (public/images/carousel); alt text lives in the dictionary
const PHOTOS = ["anniversary", "faire", "ktane", "projects"] as const;

export default function Home() {
  const { t } = useLanguage();
  const slides = PHOTOS.map((photo) => ({ src: `/images/carousel/${photo}.webp`, alt: t.home.photos[photo] }));

  return (
    <main>
      {/* Full width, edge to edge */}
      <Carousel slides={slides} label={t.carousel.label} />

      {/* Like the old home page: a short intro next to the HackerSchool video */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:py-20">
        <div className="grid items-center gap-10 rounded-xs border border-line bg-surface p-7 sm:p-10 lg:grid-cols-2">
          <div>
            <p className="font-heading text-lg text-accent">Break. Learn. Build.</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">{t.home.about.title}</h2>
            <p className="mt-5 text-lg text-fg-muted">{t.home.about.text}</p>
            <Link to="/about" className="btn mt-8">
              {t.home.about.cta}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="aspect-video overflow-hidden rounded-xs border border-line bg-black">
            {/* youtube-nocookie: no tracking cookies until the visitor plays the video */}
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${site.youtubeVideoId}`}
              title={t.home.about.videoTitle}
              loading="lazy"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
        </div>

        {/* Under the video box: next workshops and events from the backend */}
        <div className="mt-6">
          <UpcomingEvents />
        </div>
      </section>
    </main>
  );
}
