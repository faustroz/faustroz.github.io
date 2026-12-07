"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { PROJECT_CATEGORIES } from "@/lib/hub/content.mjs";

const INITIAL_VISIBLE = 8;

function WorkCard({ project, featured }) {
  const className = `lp-work${featured ? " lp-work--feature" : ""}`;

  const content = (
    <>
      <div className="lp-work__media">
        <Image
          src={project.image}
          alt={`${project.name} preview`}
          fill
          sizes={
            featured
              ? "(min-width: 900px) 66vw, 100vw"
              : "(min-width: 900px) 33vw, 100vw"
          }
          className={project.imageClass}
        />
      </div>

      <div className="lp-work__body">
        <div className="lp-work__row">
          <div>
            <p className="lp-work__tag">{project.tag}</p>
            <h4 className="lp-work__name">{project.name}</h4>
          </div>
          {project.href ? (
            <ArrowUpRight className="lp-work__arrow" aria-hidden="true" />
          ) : null}
        </div>

        <p className="lp-work__desc">{project.description}</p>
      </div>
    </>
  );

  return project.href ? (
    <Link
      href={project.href}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open ${project.name} website`}
      className={className}
    >
      {content}
    </Link>
  ) : (
    <article className={className}>{content}</article>
  );
}

function MapSlideshow({ map }) {
  const [index, setIndex] = useState(0);
  const total = map.slides.length;
  const slide = map.slides[index];

  function go(next) {
    setIndex((next + total) % total);
  }

  return (
    <article
      className="lp-work lp-slideshow"
      role="group"
      aria-roledescription="carousel"
      aria-label={`${map.name} slideshow`}
    >
      <div className="lp-work__media">
        <Image
          key={slide.image}
          src={slide.image}
          alt={`${map.name} - ${slide.name}`}
          fill
          sizes="(min-width: 900px) 33vw, 100vw"
          className="object-cover"
        />

        <button
          type="button"
          className="lp-slideshow__nav lp-slideshow__nav--prev"
          aria-label="Previous image"
          onClick={() => go(index - 1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="lp-slideshow__nav lp-slideshow__nav--next"
          aria-label="Next image"
          onClick={() => go(index + 1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>

        <div className="lp-slideshow__dots">
          {map.slides.map((item, i) => (
            <button
              key={item.image}
              type="button"
              className="lp-slideshow__dot"
              aria-label={`Show ${item.name}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      </div>

      <div className="lp-work__body">
        <div className="lp-work__row">
          <div>
            <p className="lp-work__tag">{map.tag}</p>
            <h4 className="lp-work__name">{map.name}</h4>
          </div>
          <span className="lp-slideshow__count">
            {index + 1} / {total}
          </span>
        </div>

        <p className="lp-work__desc">{slide.description}</p>
      </div>
    </article>
  );
}

export default function Projects() {
  const [activeId, setActiveId] = useState(PROJECT_CATEGORIES[0].id);
  const [expanded, setExpanded] = useState(false);

  const category =
    PROJECT_CATEGORIES.find((item) => item.id === activeId) ??
    PROJECT_CATEGORIES[0];
  const hasMore = category.items.length > INITIAL_VISIBLE;
  const visibleItems = expanded
    ? category.items
    : category.items.slice(0, INITIAL_VISIBLE);

  function selectCategory(id) {
    setActiveId(id);
    setExpanded(false);
  }

  return (
    <section id="portfolio" className="lp-section lp-section--soft">
      <div className="lp-shell">
        <div className="lp-section__head">
          <div>
            <p className="lp-eyebrow">Selected work</p>
            <h2 className="lp-h2">Portfolio</h2>
          </div>
          <p className="lp-section__intro">
            Three areas of work: shipped games and applications, playable map
            showcases, and production-ready 3D assets.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Portfolio categories"
          className="lp-tabs"
        >
          {PROJECT_CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={item.id === category.id}
              aria-controls={`panel-${item.id}`}
              className="lp-tab"
              onClick={() => selectCategory(item.id)}
            >
              {item.title}
              <span className="lp-tab__count">{item.items.length}</span>
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id={`panel-${category.id}`}
          aria-labelledby={`tab-${category.id}`}
          className="lp-workgroup"
        >
          <div className="lp-workgroup__head">
            <p className="lp-eyebrow">
              {category.index} / {category.title}
            </p>
            <h3 className="lp-workgroup__title">{category.title}</h3>
            <p className="lp-workgroup__desc">{category.description}</p>
          </div>

          <div className="lp-works">
            {visibleItems.map((project, index) =>
              project.slides ? (
                <MapSlideshow
                  key={`${category.id}-${project.id}`}
                  map={project}
                />
              ) : (
                <WorkCard
                  key={`${category.id}-${project.name}`}
                  project={project}
                  featured={category.id === "projects" && index === 0}
                />
              ),
            )}
          </div>

          {hasMore ? (
            <div className="lp-works__more">
              <button
                type="button"
                className="lp-btn lp-btn--ghost"
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded
                  ? "Tampilkan lebih sedikit"
                  : `Lihat semua (${category.items.length})`}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
