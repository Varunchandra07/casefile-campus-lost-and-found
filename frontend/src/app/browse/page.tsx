"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownWideNarrow,
  BriefcaseBusiness,
  Clock3,
  Droplets,
  Headphones,
  KeyRound,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Glasses,
  Wallet,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import {
  SAMPLE_PUBLIC_ITEMS,
  fetchPublicBoard,
  type PublicBoardItem,
} from "@/lib/public-board-data";

type KindFilter = "all" | "lost" | "found";
type SortOrder = "newest" | "oldest";

function relativeTime(value: string): string {
  const elapsed = Date.now() - Date.parse(value);
  if (!Number.isFinite(elapsed)) return "Recently";
  const minutes = Math.max(0, Math.floor(elapsed / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

function ItemIcon({ category }: { category: string }) {
  const normalized = category.toLowerCase();
  if (normalized.includes("key")) return <KeyRound aria-hidden="true" />;
  if (normalized.includes("wallet")) return <Wallet aria-hidden="true" />;
  if (normalized.includes("drink") || normalized.includes("bottle"))
    return <Droplets aria-hidden="true" />;
  if (normalized.includes("electronic") || normalized.includes("audio"))
    return <Headphones aria-hidden="true" />;
  if (normalized.includes("accessor") || normalized.includes("glass"))
    return <Glasses aria-hidden="true" />;
  return <BriefcaseBusiness aria-hidden="true" />;
}

export default function BrowsePage() {
  const [items, setItems] = useState<PublicBoardItem[]>(SAMPLE_PUBLIC_ITEMS);
  const [live, setLive] = useState(false);
  const [kind, setKind] = useState<KindFilter>("all");
  const [zone, setZone] = useState("all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [deskOnly, setDeskOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");

  const refresh = useCallback(async () => {
    try {
      const records = await fetchPublicBoard();
      setItems(records.length ? records : SAMPLE_PUBLIC_ITEMS);
      setLive(records.length > 0);
    } catch {
      setItems(SAMPLE_PUBLIC_ITEMS);
      setLive(false);
    }
  }, []);

  useEffect(() => {
    const initialKind = new URLSearchParams(window.location.search).get("kind");
    if (initialKind === "lost" || initialKind === "found") setKind(initialKind);
    void refresh();
    const timer = window.setInterval(() => void refresh(), 20_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const zones = useMemo(
    () =>
      [...new Set(items.map((item) => item.zone))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [items],
  );
  const categories = useMemo(
    () =>
      [...new Set(items.map((item) => item.category))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [items],
  );
  const visibleItems = useMemo(() => {
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return items
      .filter((item) => {
        if (kind !== "all" && item.kind !== kind) return false;
        if (zone !== "all" && item.zone !== zone) return false;
        if (category !== "all" && item.category !== category) return false;
        if (deskOnly && !item.heldAtDesk) return false;
        const haystack =
          `${item.number} ${item.title} ${item.category} ${item.zone}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .sort((a, b) => {
        const timeA = Date.parse(a.createdAt) || 0;
        const timeB = Date.parse(b.createdAt) || 0;
        return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
      });
  }, [category, deskOnly, items, kind, query, sortOrder, zone]);

  const filtered = Boolean(
    kind !== "all" ||
    zone !== "all" ||
    category !== "all" ||
    query.trim() ||
    deskOnly,
  );
  const clearFilters = () => {
    setKind("all");
    setZone("all");
    setCategory("all");
    setQuery("");
    setDeskOnly(false);
    setSortOrder("newest");
  };

  const tabs: { value: KindFilter; label: string; count: number }[] = [
    { value: "all", label: "All files", count: items.length },
    {
      value: "lost",
      label: "Lost cases",
      count: items.filter((item) => item.kind === "lost").length,
    },
    {
      value: "found",
      label: "Found evidence",
      count: items.filter((item) => item.kind === "found").length,
    },
  ];

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="board-page">
        <section className="board-intro">
          <div>
            <span className="section-kicker">
              CAMPUS DISPATCH / PUBLIC VIEW
            </span>
            <h1>
              Every clue, <em>in the open.</em>
            </h1>
            <p>
              Scan recent lost Cases and found Evidence. Personal notes and
              verification clues stay private.
            </p>
          </div>
          <span className={`board-status ${live ? "is-live" : "is-demo"}`}>
            <i /> {live ? "LIVE CAMPUS FEED" : "DEMO CAMPUS · SAMPLE FILES"}
          </span>
        </section>

        <section className="board-toolbar" aria-label="Filter the public board">
          <div className="board-search">
            <Search size={17} aria-hidden="true" />
            <label className="sr-only" htmlFor="public-board-search">
              Search campus items
            </label>
            <input
              id="public-board-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search an item, category, color, zone, or case number..."
            />
          </div>
          <div className="board-select-wrap">
            <label className="sr-only" htmlFor="public-board-zone">
              Campus zone
            </label>
            <MapPin size={15} aria-hidden="true" />
            <select
              id="public-board-zone"
              value={zone}
              onChange={(event) => setZone(event.target.value)}
            >
              <option value="all">All campus zones</option>
              {zones.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="board-select-wrap">
            <label className="sr-only" htmlFor="public-board-category">
              Item category
            </label>
            <select
              id="public-board-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="all">All categories</option>
              {categories.map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="board-select-wrap sort-select">
            <label className="sr-only" htmlFor="public-board-sort">
              Sort items
            </label>
            <ArrowDownWideNarrow size={15} aria-hidden="true" />
            <select
              id="public-board-sort"
              value={sortOrder}
              onChange={(event) =>
                setSortOrder(event.target.value as SortOrder)
              }
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
          <button
            type="button"
            className={`board-desk-filter ${deskOnly ? "active" : ""}`}
            aria-pressed={deskOnly}
            onClick={() => setDeskOnly((current) => !current)}
          >
            <ShieldCheck size={16} aria-hidden="true" /> Held at desk
          </button>
        </section>

        <div className="board-tabs-row">
          <div
            className="board-tabs"
            role="group"
            aria-label="Filter by item type"
          >
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={kind === tab.value}
                className={kind === tab.value ? "active" : ""}
                onClick={() => setKind(tab.value)}
              >
                {tab.label}
                <span>{String(tab.count).padStart(2, "0")}</span>
              </button>
            ))}
          </div>
          <div className="board-results" aria-live="polite">
            Showing <strong>{visibleItems.length}</strong> of {items.length}{" "}
            public files
            {filtered && (
              <button type="button" onClick={clearFilters}>
                <RotateCcw size={13} /> Clear filters
              </button>
            )}
          </div>
        </div>

        {visibleItems.length ? (
          <section
            className="public-board-grid"
            aria-label="Public campus lost and found files"
          >
            {visibleItems.map((item) => (
              <article
                className={`public-item-card ${item.kind === "lost" ? "lost" : "found"}`}
                key={item.id}
              >
                <div className="public-card-head">
                  <span className="public-file-number">{item.number}</span>
                  <time dateTime={item.createdAt}>
                    {relativeTime(item.createdAt)}
                  </time>
                </div>
                <div className="public-object-stage" aria-hidden="true">
                  <div className="object-halo" />
                  <div className="public-object">
                    <ItemIcon category={item.category} />
                  </div>
                  <span className="object-shadow" />
                  <span className="object-kind-stamp">
                    {item.kind === "lost" ? "MISSING" : "RECOVERED"}
                  </span>
                </div>
                <div className="public-card-copy">
                  <span className="public-item-category">
                    {item.category} <i>·</i>{" "}
                    {item.kind === "lost" ? "Lost Case" : "Found Evidence"}
                  </span>
                  <h2>{item.title}</h2>
                  <div className="public-item-location">
                    <MapPin size={14} aria-hidden="true" />
                    {item.zone}
                  </div>
                  <div className="public-card-foot">
                    {item.heldAtDesk ? (
                      <span className="desk-tag">
                        <ShieldCheck size={13} /> Held at campus desk
                      </span>
                    ) : (
                      <span className="status-tag">
                        <Clock3 size={13} />{" "}
                        {item.status === "matched"
                          ? "Lead in progress"
                          : "Open file"}
                      </span>
                    )}
                    <Link
                      href="/cases"
                      aria-label={`Sign in and check your files for ${item.title}`}
                    >
                      Check my files <span>↗</span>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className="board-empty">
            <div>
              <Search size={22} />
            </div>
            <h2>No files match these filters</h2>
            <p>
              Try a broader search or clear the filters to see every active
              campus file.
            </p>
            <button
              type="button"
              className="button button-dark"
              onClick={clearFilters}
            >
              Show all files
            </button>
          </section>
        )}

        <aside className="board-privacy-note">
          <ShieldCheck size={17} /> Public cards show item recognition details
          only. Reporter identity, descriptions, and secret verification clues
          are never shown.
        </aside>
      </main>
    </div>
  );
}
