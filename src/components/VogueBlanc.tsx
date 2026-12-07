"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowUpRight,
  ArrowRight,
  Search,
  MapPin,
  CalendarDays,
  Plus,
  X,
  SlidersHorizontal,
  Check,
  Sparkles,
  Shirt,
  Bookmark,
  Ticket,
  Trash2,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  samples,
  sampleEvents,
  editorialScene,
  eventDate,
} from "@/lib/samples";
import {
  categories,
  type FashionEvent,
  type Garment,
  type Lookbook,
  type Outfit,
  type Reservation,
  type Scene,
} from "@/lib/types";
import { emptyScene, restoreScene, sceneSchema } from "@/lib/scene";
import { extractColor } from "@/lib/palette";
import Modal from "./Modal";
import Auth from "./Auth";
const Studio = dynamic(() => import("./Studio"), {
  ssr: false,
  loading: () => <div className="loading">Preparing your styling canvas…</div>,
});
type Page =
  | "Discover"
  | "Styling studio"
  | "My wardrobe"
  | "Lookbooks"
  | "My plans"
  | "Admin";
const pages: Page[] = [
  "Discover",
  "Styling studio",
  "My wardrobe",
  "Lookbooks",
  "My plans",
];
function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
export default function VogueBlanc() {
  const [page, setPage] = useState<Page>("Discover");
  const [user, setUser] = useState<User | null>(null);
  const [events, setEvents] = useState<FashionEvent[]>(sampleEvents);
  const [wardrobe, setWardrobe] = useState<Garment[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [lookbooks, setLookbooks] = useState<Lookbook[]>([]);
  const [message, setMessage] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<FashionEvent | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All events");
  const [city, setCity] = useState("All cities");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [studio, setStudio] = useState({
    key: "draft",
    scene: emptyScene,
    title: "",
    event: "",
    id: "",
  });
  const [busy, setBusy] = useState(false);
  const [pendingPublish, setPendingPublish] = useState<{
    blob: Blob;
    title: string;
  } | null>(null);
  const [editing, setEditing] = useState<Garment | null>(null);
  const [loaded, setLoaded] = useState(!supabase);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const handle = user?.user_metadata?.handle || "";
  const notify = useCallback((text: string) => setMessage(text), []);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  const loadEvents = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc("get_events");
    if (error) {
      notify("Events could not be refreshed. Please retry. " + error.message);
      setLoaded(true);
      return;
    }
    setEvents(data?.length ? (data as FashionEvent[]) : sampleEvents);
    setLoaded(true);
  }, [notify]);
  const loadMember = useCallback(
    async (member: User) => {
      if (!supabase) return;
      const [g, o, r] = await Promise.all([
        supabase
          .from("garments")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("outfits")
          .select("*")
          .order("updated_at", { ascending: false }),
        supabase.from("reservations").select("*").eq("status", "active"),
      ]);
      if (g.error || o.error || r.error) {
        notify(
          "Some account data could not load. " +
            (g.error || o.error || r.error)!.message,
        );
        return;
      }
      const resolved: Garment[] = await Promise.all(
        g.data.map(async (row) => {
          const signed = await supabase!.storage
            .from("wardrobe")
            .createSignedUrl(row.cutout_path || row.object_path, 3600);
          fail(signed.error);
          return { ...row, src: signed.data!.signedUrl };
        }),
      );
      const current = (await supabase.auth.getUser()).data.user;
      if (current?.id !== member.id) return;
      setWardrobe(resolved);
      setOutfits(o.data as Outfit[]);
      setReservations(r.data as Reservation[]);
    },
    [notify],
  );
  const loadLookbooks = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("lookbooks")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) notify("Lookbooks could not load. " + error.message);
    else setLookbooks(data);
  }, [notify]);
  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) =>
      setUser(session?.user || null),
    );
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) notify(error.message);
      else setUser(data.session?.user || null);
    });
    return () => subscription.unsubscribe();
  }, [notify]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- These callbacks fetch external data asynchronously.
    void loadEvents();
    void loadLookbooks();
    const timer = setInterval(() => {
      void loadEvents();
    }, 15000);
    return () => clearInterval(timer);
  }, [loadEvents, loadLookbooks]);
  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Clear private caches when the authenticated identity changes.
      setWardrobe([]);
      setOutfits([]);
      setReservations([]);
      return;
    }
    const refresh = () =>
      loadMember(user).catch((error) => notify(error.message));
    void refresh();
    const timer = setInterval(() => void refresh(), 15000);
    return () => clearInterval(timer);
  }, [user, loadMember, notify]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 8000);
    return () => clearTimeout(timer);
  }, [message]);
  const go = (next: Page) => {
    if (next === "Styling studio") {
      try {
        setStudio({
          key: crypto.randomUUID(),
          scene: restoreScene(localStorage.getItem("vb-draft")),
          title: localStorage.getItem("vb-draft-title") || "",
          event: localStorage.getItem("vb-draft-event") || "",
          id: "",
        });
      } catch {
        setStudio({
          key: crypto.randomUUID(),
          scene: emptyScene,
          title: "",
          event: "",
          id: "",
        });
      }
    }
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const styleFor = (
    event?: FashionEvent,
    scene: Scene = emptyScene,
    title = "",
  ) => {
    setStudio({
      key: crypto.randomUUID(),
      scene,
      title,
      event: event?.id || "",
      id: "",
    });
    setSelectedEvent(null);
    setPage("Styling studio");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const saveLook = async (scene: Scene, title: string, eventId: string) => {
    if (!user || !supabase) {
      setAuthOpen(true);
      return;
    }
    const validated = sceneSchema.parse(scene);
    const id = studio.id || crypto.randomUUID();
    const row = {
      id,
      user_id: user.id,
      title: title.trim() || "Untitled look",
      scene: validated,
      event_id: eventId.startsWith("sample-") ? null : eventId || null,
      updated_at: new Date().toISOString(),
    };
    const { error } = studio.id
      ? await supabase
          .from("outfits")
          .update({
            title: row.title,
            scene: row.scene,
            event_id: row.event_id,
            updated_at: row.updated_at,
          })
          .eq("id", studio.id)
      : await supabase.from("outfits").insert(row);
    fail(error);
    setStudio((prev) => ({ ...prev, id }));
    await loadMember(user);
    notify("Look saved to your account.");
  };
  const publishLook = async (blob: Blob, title: string) => {
    if (!user || !supabase) {
      setAuthOpen(true);
      return;
    }
    setPendingPublish({ blob, title });
  };
  const confirmPublish = () =>
    run(async () => {
      if (!supabase || !user || !pendingPublish) return;
      const path = `${user.id}/${crypto.randomUUID()}.png`;
      fail(
        (
          await supabase.storage
            .from("lookbooks")
            .upload(path, pendingPublish.blob, { contentType: "image/png" })
        ).error,
      );
      const { error } = await supabase.from("lookbooks").insert({
        user_id: user.id,
        title: pendingPublish.title.trim() || "Untitled look",
        handle,
        image_path: path,
      });
      if (error) {
        await supabase.storage.from("lookbooks").remove([path]);
        throw error;
      }
      setPendingPublish(null);
      await loadLookbooks();
      notify(
        "Your lookbook is now public. You can unpublish it from Lookbooks.",
      );
    });
  const book = (event: FashionEvent) =>
    run(async () => {
      if (event.demo) {
        notify("This is a sample event. No real reservations are accepted.");
        return;
      }
      if (!user || !supabase) {
        setSelectedEvent(null);
        setAuthOpen(true);
        return;
      }
      const result = await supabase.rpc("reserve_event", {
        target_event: event.id,
      });
      fail(result.error);
      await Promise.all([loadEvents(), loadMember(user)]);
      setSelectedEvent(null);
      notify("Your pass is reserved. Find it in My plans.");
    });
  const filteredEvents = events.filter(
    (e) =>
      (filter === "All events" || e.category === filter) &&
      (city === "All cities" || city === e.city) &&
      `${e.title} ${e.city} ${e.venue}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const garments = [...samples, ...wardrobe];
  const openLook = (look: Outfit) => {
    const parsed = sceneSchema.safeParse(look.scene);
    if (!parsed.success) {
      notify("This saved look uses an unsupported format.");
      return;
    }
    setStudio({
      key: crypto.randomUUID(),
      scene: parsed.data,
      title: look.title,
      event: look.event_id || "",
      id: look.id,
    });
    setPage("Styling studio");
  };
  return (
    <>
      <div className="announcement">
        A considered way to show up.{" "}
        <span>Discover. Style. Make an impression.</span>
        <ArrowUpRight size={13} />
      </div>
      <header className="header">
        <button
          className="wordmark"
          onClick={() => go("Discover")}
          aria-label="VogueBlanc home"
        >
          VOGUE<span>BLANC</span>
          <span className="wordmark-dot">®</span>
        </button>
        <nav aria-label="Main navigation">
          {pages.map((p) => (
            <button
              key={p}
              className={page === p ? "nav-active" : ""}
              onClick={() => go(p)}
            >
              {p}
            </button>
          ))}
        </nav>
        <button
          className="member-button"
          onClick={() => (user ? setAccountOpen(true) : setAuthOpen(true))}
        >
          {user ? "@" + (handle || "member") : "Become a member"}
          <ArrowUpRight size={15} />
        </button>
      </header>
      <main id="main">
        {page === "Discover" && (
          <>
            <section className="hero">
              <div className="hero-copy">
                <div className="eyebrow">
                  <span className="short-line" /> THE WORLD IS YOUR RUNWAY
                </div>
                <h1>
                  Good plans.
                  <br />
                  Even better
                  <br />
                  <em>outfits.</em>
                </h1>
                <p>
                  Find your next fashion moment.
                  <br />
                  Then make it entirely your own.
                </p>
                <div className="hero-actions">
                  <button
                    className="button dark"
                    onClick={() =>
                      document
                        .getElementById("events")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                  >
                    Explore events <ArrowUpRight size={17} />
                  </button>
                  <button
                    className="text-button"
                    onClick={() => go("Styling studio")}
                  >
                    Enter the styling studio <ArrowRight size={16} />
                  </button>
                </div>
                <div className="hero-note">
                  <span className="tiny-star">✳</span>
                  <span>
                    A little inspiration.
                    <br />
                    <strong>A look only you could create.</strong>
                  </span>
                </div>
              </div>
              <div className="hero-image">
                <img
                  src="/images/atelier.jpg"
                  alt="Street-style tailoring in a sunlit city"
                  fetchPriority="high"
                />
                <span className="image-corner">
                  THE VOGUEBLANC PERSPECTIVE — VOL. 01
                </span>
                <div className="image-caption">
                  <span>STYLE IS PERSONAL.</span>
                  <p>
                    Make an entrance.
                    <br />
                    <em>On your own terms.</em>
                  </p>
                  <button
                    aria-label="Explore the styling studio"
                    onClick={() => go("Styling studio")}
                  >
                    <ArrowUpRight size={25} />
                  </button>
                </div>
              </div>
              <span className="hero-side">
                CURATED OCCASIONS. CONSIDERED STYLE.
              </span>
            </section>
            <div className="manifesto-strip">
              <span>FIND YOUR OCCASION</span>
              <span>✳</span>
              <span>CURATE YOUR LOOK</span>
              <span>✳</span>
              <span>MAKE IT YOUR OWN</span>
              <span>✳</span>
              <span>VOGUEBLANC</span>
            </div>
            <section className="events-section page" id="events">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">ON THE CALENDAR</p>
                  <h2>Worth dressing up for.</h2>
                </div>
                <p className="muted">
                  A curated edit of what’s happening next.
                  <br />
                  Find your scene. We’ll help with the look.
                </p>
              </div>
              <div className="event-tools">
                <div className="tabs" role="group" aria-label="Event category">
                  {["All events", "Runway", "Exhibition", "Pop-up"].map((c) => (
                    <button
                      className={filter === c ? "active" : ""}
                      key={c}
                      onClick={() => setFilter(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="inline event-search">
                  <label className="search-input">
                    <Search size={17} />
                    <input
                      aria-label="Search events"
                      placeholder="Search events, cities…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <button
                    className={"filter-button " + (filtersOpen ? "active" : "")}
                    aria-label="Filter by city"
                    aria-expanded={filtersOpen}
                    onClick={() => setFiltersOpen(!filtersOpen)}
                  >
                    <SlidersHorizontal size={17} />
                  </button>
                </div>
              </div>
              {filtersOpen && (
                <div className="filter-panel">
                  <label>
                    City
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    >
                      <option>All cities</option>
                      {[...new Set(events.map((e) => e.city))].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="text-button"
                    onClick={() => {
                      setCity("All cities");
                      setFilter("All events");
                      setQuery("");
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              )}
              {events.every((e) => e.demo) && (
                <p className="sample-notice">
                  THE DEMO EDIT{" "}
                  <span>
                    Fictional events for exploring VogueBlanc. Reservations are
                    disabled.
                  </span>
                </p>
              )}
              {!loaded ? (
                <div className="empty">Loading the calendar…</div>
              ) : (
                <div className="event-grid">
                  {filteredEvents.map((e, index) => (
                    <button
                      className="event-card"
                      key={e.id}
                      onClick={() => setSelectedEvent(e)}
                    >
                      <div className="event-image">
                        <img
                          src={e.image || "/images/studio.jpg"}
                          alt={e.title}
                          loading="lazy"
                        />
                        <span className="event-tag">{e.category}</span>
                        <span className="event-date">
                          <strong>
                            {eventDate(e.starts_at).split(" ")[0]}
                          </strong>
                          {eventDate(e.starts_at).split(" ")[1]}
                        </span>
                        <span className="event-number">0{index + 1}</span>
                      </div>
                      <div className="event-meta">
                        <span>
                          <MapPin size={12} />
                          {e.city}
                        </span>
                        <span>
                          {e.demo
                            ? "SAMPLE EVENT"
                            : e.available
                              ? `${e.available} PLACES LEFT`
                              : "SOLD OUT"}
                        </span>
                      </div>
                      <h3>
                        {e.title}
                        <ArrowUpRight size={21} />
                      </h3>
                      <p>
                        {e.venue} <span>·</span> {e.dress_code.split(" · ")[0]}
                      </p>
                    </button>
                  ))}
                </div>
              )}
              {loaded && !filteredEvents.length && (
                <div className="empty">
                  <Search size={28} />
                  <h3>No occasions found.</h3>
                  <p>Try another city or reset your filters.</p>
                  <button
                    className="button"
                    onClick={() => {
                      setQuery("");
                      setCity("All cities");
                      setFilter("All events");
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </section>
            <section className="studio-teaser page">
              <div className="teaser-art">
                <div className="teaser-label">
                  THE PERSONAL EDIT <span>01 — 06</span>
                </div>
                <img
                  className="teaser-blazer"
                  src="/garments/blazer.svg"
                  alt="Tailored charcoal blazer"
                />
                <img
                  className="teaser-trousers"
                  src="/garments/trousers.svg"
                  alt="Wide-leg trousers"
                />
                <img
                  className="teaser-bag"
                  src="/garments/bag.svg"
                  alt="Crescent leather bag"
                />
                <span className="teaser-note">
                  a study in everyday elegance
                </span>
              </div>
              <div className="teaser-copy">
                <p className="eyebrow">YOUR WARDROBE. REIMAGINED.</p>
                <h2>
                  A little playing.
                  <br />
                  <em>A lot of possibility.</em>
                </h2>
                <p>
                  Bring your pieces together in a space made for
                  experimentation. Layer, rearrange, and find the look that
                  feels like you.
                </p>
                <button
                  className="button dark"
                  onClick={() =>
                    styleFor(undefined, editorialScene, "The everyday edit")
                  }
                >
                  Try the styling studio <ArrowUpRight size={17} />
                </button>
                <small>No account needed. Just your point of view.</small>
              </div>
            </section>
          </>
        )}
        {page === "Styling studio" && (
          <section className="studio-page">
            <div className="page-title">
              <div>
                <p className="eyebrow">A SPACE FOR YOUR POINT OF VIEW</p>
                <h1>The styling studio.</h1>
              </div>
              <p className="muted">
                Arrange. Experiment. Make it yours.
                <br />A flat-lay composition, not a virtual fitting room.
              </p>
            </div>
            <Studio
              key={studio.key}
              garments={garments}
              initialScene={studio.scene}
              initialTitle={studio.title}
              initialEvent={studio.event}
              events={events}
              handle={handle}
              onSave={saveLook}
              onPublish={publishLook}
              notify={notify}
            />
          </section>
        )}
        {page === "My wardrobe" && (
          <section className="page inner-page">
            <div className="section-heading">
              <div>
                <p className="eyebrow">THE PIECES THAT MAKE YOU, YOU</p>
                <h1>My wardrobe.</h1>
              </div>
              <button
                className="button dark"
                onClick={() => (user ? setUploadOpen(true) : setAuthOpen(true))}
              >
                <Plus size={17} /> Add a garment
              </button>
            </div>
            {!user && (
              <div className="callout">
                <Shirt size={24} />
                <div>
                  <h3>Make room for your own collection.</h3>
                  <p>
                    Join to upload your garments and keep a private digital
                    wardrobe. Explore the sample edit below.
                  </p>
                </div>
                <button className="button" onClick={() => setAuthOpen(true)}>
                  Join VogueBlanc <ArrowUpRight size={16} />
                </button>
              </div>
            )}
            <div className="wardrobe-grid">
              {garments.map((g) => (
                <article className="wardrobe-card" key={g.id}>
                  <div className="wardrobe-image">
                    <img src={g.src} alt={g.name} />
                    <span className="wardrobe-kind">
                      {g.id.startsWith("sample")
                        ? "SAMPLE PIECE"
                        : g.status === "ready"
                          ? "YOUR WARDROBE"
                          : g.status?.toUpperCase()}
                    </span>
                  </div>
                  <div className="wardrobe-info">
                    <h3>{g.name}</h3>
                    <p>
                      {g.category}
                      <span
                        className="color-dot"
                        style={{ background: g.color }}
                      />
                    </p>
                    {g.status === "failed" && (
                      <p className="error-text">
                        Cutout unavailable. Original image is usable.
                      </p>
                    )}
                    <div className="inline">
                      <button
                        className="text-button"
                        onClick={() =>
                          styleFor(
                            undefined,
                            {
                              version: 1,
                              items: [
                                {
                                  id: crypto.randomUUID(),
                                  garmentId: g.id,
                                  x: 150,
                                  y: 150,
                                  width: 190,
                                  height: 225,
                                  rotation: 0,
                                },
                              ],
                            },
                            g.name,
                          )
                        }
                      >
                        Style this piece <ArrowUpRight size={15} />
                      </button>
                      {!g.id.startsWith("sample") && (
                        <button
                          className="text-button"
                          onClick={() => setEditing(g)}
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
        {page === "Lookbooks" && (
          <section className="page inner-page">
            <div className="section-heading">
              <div>
                <p className="eyebrow">A COLLECTION OF PERSPECTIVES</p>
                <h1>The lookbook edit.</h1>
              </div>
              <button
                className="button dark"
                onClick={() => go("Styling studio")}
              >
                Create your look <Plus size={17} />
              </button>
            </div>
            <p className="muted intro-text">
              A little inspiration for your next entrance. Member looks are
              shared only when their creators choose to publish.
            </p>
            <div className="lookbook-grid">
              <button
                className="editorial-look"
                onClick={() =>
                  styleFor(undefined, editorialScene, "The everyday edit")
                }
              >
                <div className="editorial-look-art">
                  <img src="/garments/blazer.svg" alt="Charcoal blazer" />
                  <img src="/garments/trousers.svg" alt="Wide-leg trousers" />
                  <img src="/garments/bag.svg" alt="Brown crescent bag" />
                </div>
                <span className="eyebrow">THE VOGUEBLANC EDIT · SAMPLE</span>
                <h3>The everyday edit.</h3>
                <p>
                  Quiet tones. Confident lines. <ArrowUpRight size={17} />
                </p>
              </button>
              {lookbooks.map((l) => (
                <article className="published-look" key={l.id}>
                  <a
                    href={
                      supabase!.storage
                        .from("lookbooks")
                        .getPublicUrl(l.image_path).data.publicUrl
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      src={
                        supabase!.storage
                          .from("lookbooks")
                          .getPublicUrl(l.image_path).data.publicUrl
                      }
                      alt={l.title}
                      loading="lazy"
                    />
                  </a>
                  <h3>{l.title}</h3>
                  <p>@{l.handle || "member"}</p>
                  {l.user_id === user?.id && (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          fail(
                            (
                              await supabase!.storage
                                .from("lookbooks")
                                .remove([l.image_path])
                            ).error,
                          );
                          fail(
                            (
                              await supabase!
                                .from("lookbooks")
                                .delete()
                                .eq("id", l.id)
                            ).error,
                          );
                          await loadLookbooks();
                          notify(
                            "Lookbook unpublished. Previously downloaded copies cannot be recalled.",
                          );
                        })
                      }
                    >
                      Unpublish <X size={14} />
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
        {page === "My plans" && (
          <section className="page inner-page">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR NEXT CHAPTER</p>
                <h1>Plans & saved looks.</h1>
              </div>
              <button className="button" onClick={() => go("Discover")}>
                Find an occasion <ArrowUpRight size={17} />
              </button>
            </div>
            {!user ? (
              <div className="empty">
                <Bookmark size={30} />
                <h2>Keep the looks. Make the plans.</h2>
                <p>Sign in to save outfits and manage event passes.</p>
                <button
                  className="button dark"
                  onClick={() => setAuthOpen(true)}
                >
                  Sign in
                </button>
              </div>
            ) : (
              <>
                <h2 className="subheading">
                  Your passes <span>{reservations.length}</span>
                </h2>
                {!reservations.length && (
                  <p className="muted">
                    No reservations yet. Find an event that speaks to you.
                  </p>
                )}
                <div className="plans-grid">
                  {reservations.map((r) => {
                    const e = events.find((e) => e.id === r.event_id);
                    return (
                      <article className="pass" key={r.id}>
                        <div className="inline">
                          <Ticket size={20} />
                          <span className="eyebrow">CONFIRMED RESERVATION</span>
                        </div>
                        <h3>{e?.title || "Reserved event"}</h3>
                        <p>
                          {e
                            ? `${eventDate(e.starts_at)} · ${e.venue}, ${e.city}`
                            : "Event details are currently unavailable. Contact the organizer."}
                        </p>
                        <code>PASS / {r.id}</code>
                        <div className="inline">
                          <button
                            className="button dark"
                            onClick={() => styleFor(e)}
                          >
                            Plan my look
                          </button>
                          <button
                            className="text-button"
                            disabled={busy}
                            onClick={() =>
                              run(async () => {
                                fail(
                                  (
                                    await supabase!.rpc("cancel_reservation", {
                                      target_reservation: r.id,
                                    })
                                  ).error,
                                );
                                await Promise.all([
                                  loadMember(user),
                                  loadEvents(),
                                ]);
                                notify("Reservation cancelled.");
                              })
                            }
                          >
                            Cancel reservation
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <h2 className="subheading">
                  Saved looks <span>{outfits.length}</span>
                </h2>
                {!outfits.length && (
                  <p className="muted">
                    Your next favorite look is waiting in the studio.
                  </p>
                )}
                <div className="saved-grid">
                  {outfits.map((o) => (
                    <article className="saved-look" key={o.id}>
                      <div className="saved-preview">
                        {sceneSchema.safeParse(o.scene).success &&
                          o.scene.items.map((i) => {
                            const g = garments.find(
                              (g) => g.id === i.garmentId,
                            );
                            return g ? (
                              <img
                                key={i.id}
                                src={g.src}
                                alt=""
                                style={{
                                  left: `${i.x / 5}%`,
                                  top: `${i.y / 7}%`,
                                  width: `${i.width / 5}%`,
                                  height: `${i.height / 7}%`,
                                  transform: `rotate(${i.rotation}deg)`,
                                }}
                              />
                            ) : null;
                          })}
                      </div>
                      <h3>{o.title}</h3>
                      <p className="muted small">
                        {events.find((e) => e.id === o.event_id)?.title ||
                          "Your personal edit"}
                      </p>
                      <div className="inline">
                        <button
                          className="text-button"
                          onClick={() => openLook(o)}
                        >
                          Open in studio <ArrowUpRight size={15} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Delete ${o.title}`}
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              fail(
                                (
                                  await supabase!
                                    .from("outfits")
                                    .delete()
                                    .eq("id", o.id)
                                ).error,
                              );
                              await loadMember(user);
                            })
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
        {page === "Admin" && user?.app_metadata?.role === "admin" && (
          <Admin
            events={events.filter((e) => !e.demo)}
            refresh={loadEvents}
            notify={notify}
          />
        )}
      </main>
      <footer className="footer">
        <div>
          <button className="wordmark" onClick={() => go("Discover")}>
            VOGUE<span>BLANC</span>
          </button>
          <p>For the occasions. For the outfits. For you.</p>
        </div>
        <div className="footer-links">
          <button onClick={() => go("Discover")}>Discover events</button>
          <button onClick={() => go("Styling studio")}>
            The styling studio
          </button>
          <button onClick={() => go("Lookbooks")}>The lookbook edit</button>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} VogueBlanc</span>
          <span>CONSIDERED STYLE. LIMITLESS POSSIBILITY.</span>
          <span>Made for your point of view.</span>
        </div>
      </footer>
      {message && (
        <div className="toast" role="status">
          <Check size={18} />
          <span>{message}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => setMessage("")}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {authOpen && (
        <Modal
          title="Welcome to VogueBlanc."
          onClose={() => setAuthOpen(false)}
        >
          <Auth
            onDone={() => {
              setAuthOpen(false);
              notify("Welcome back. Your studio draft is ready.");
            }}
          />
        </Modal>
      )}
      {selectedEvent && (
        <Modal
          title={selectedEvent.title}
          onClose={() => setSelectedEvent(null)}
        >
          <img
            className="detail-image"
            src={selectedEvent.image || "/images/studio.jpg"}
            alt={selectedEvent.title}
          />
          <p className="eyebrow">
            {selectedEvent.category} ·{" "}
            {selectedEvent.demo ? "SAMPLE EVENT" : "FASHION CALENDAR"}
          </p>
          <p>{selectedEvent.description}</p>
          <div className="event-facts">
            <p>
              <MapPin size={16} />
              {selectedEvent.venue}, {selectedEvent.city}
            </p>
            <p>
              <CalendarDays size={16} />
              {new Date(selectedEvent.starts_at).toLocaleString(undefined, {
                dateStyle: "long",
                timeStyle: "short",
              })}{" "}
              (your local time)
            </p>
            <p>
              <Sparkles size={16} />
              {selectedEvent.dress_code}
            </p>
          </div>
          {selectedEvent.demo ? (
            <p className="sample-notice">
              This is a fictional event. Explore styling without reserving a
              real pass.
            </p>
          ) : (
            <p>
              {events.find((e) => e.id === selectedEvent.id)?.available ??
                selectedEvent.available}{" "}
              places available · Free reservation
            </p>
          )}
          <div className="inline wrap">
            <button
              className="button dark"
              onClick={() => styleFor(selectedEvent)}
            >
              Plan a look <ArrowUpRight size={17} />
            </button>
            {!selectedEvent.demo && (
              <button
                className="button"
                disabled={
                  busy ||
                  !(
                    events.find((e) => e.id === selectedEvent.id)?.available ??
                    selectedEvent.available
                  ) ||
                  reservations.some((r) => r.event_id === selectedEvent.id)
                }
                onClick={() => book(selectedEvent)}
              >
                {reservations.some((r) => r.event_id === selectedEvent.id)
                  ? "Already reserved"
                  : selectedEvent.available
                    ? "Reserve a pass"
                    : "Sold out"}
              </button>
            )}
          </div>
        </Modal>
      )}
      {uploadOpen && (
        <Modal
          title="Add to your wardrobe."
          onClose={() => !busy && setUploadOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void run(async () => {
                if (!supabase || !user) return;
                const file = form.get("image") as File;
                if (
                  !["image/jpeg", "image/png", "image/webp"].includes(
                    file.type,
                  ) ||
                  file.size > 10 * 1024 * 1024 ||
                  !file.size
                )
                  throw new Error(
                    "Choose a JPG, PNG, or WebP image up to 10 MB.",
                  );
                const localUrl = URL.createObjectURL(file);
                let color: string;
                try {
                  const img = new Image();
                  img.src = localUrl;
                  await img.decode();
                  if (img.naturalWidth * img.naturalHeight > 25000000)
                    throw new Error(
                      "Please use an image smaller than 25 megapixels.",
                    );
                  color = await extractColor(localUrl);
                } finally {
                  URL.revokeObjectURL(localUrl);
                }
                const id = crypto.randomUUID();
                const path = `${user.id}/${id}/original.${file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1]}`;
                fail(
                  (
                    await supabase.storage
                      .from("wardrobe")
                      .upload(path, file, { contentType: file.type })
                  ).error,
                );
                const { error } = await supabase.from("garments").insert({
                  id,
                  user_id: user.id,
                  name: String(form.get("name")).trim(),
                  category: form.get("category"),
                  color,
                  object_path: path,
                });
                if (error) {
                  await supabase.storage.from("wardrobe").remove([path]);
                  throw error;
                }
                await loadMember(user);
                setUploadOpen(false);
                notify(
                  "Garment uploaded. The original is available while your cutout is prepared.",
                );
              });
            }}
          >
            <p className="muted">
              Use an evenly lit photo with one garment. Transparent PNGs work
              too. Your wardrobe is private.
            </p>
            <label>
              Garment name
              <input name="name" required maxLength={80} />
            </label>
            <label>
              Category
              <select aria-label="Category" name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Photo · JPG, PNG, or WebP · up to 10 MB
              <input
                name="image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
              />
            </label>
            <p className="small muted">
              Automatic cutouts need the image worker to be running. You can
              always style with the original image.
            </p>
            <button className="button dark full" disabled={busy}>
              {busy ? "Uploading…" : "Add garment"}
            </button>
          </form>
        </Modal>
      )}
      {editing && (
        <Modal title="Edit your garment." onClose={() => setEditing(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                fail(
                  (
                    await supabase!
                      .from("garments")
                      .update({
                        name: editing.name.trim(),
                        category: editing.category,
                        color: editing.color,
                      })
                      .eq("id", editing.id)
                  ).error,
                );
                await loadMember(user!);
                setEditing(null);
                notify("Garment updated.");
              });
            }}
          >
            <label>
              Name
              <input
                required
                maxLength={80}
                value={editing.name}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
              />
            </label>
            <label>
              Category
              <select
                aria-label="Category"
                value={editing.category}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    category: e.target.value as Garment["category"],
                  })
                }
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Representative color
              <input
                type="color"
                value={editing.color}
                onChange={(e) =>
                  setEditing({ ...editing, color: e.target.value })
                }
              />
            </label>
            <p className="small muted">
              Correct this color if the photo’s lighting or pattern affected
              detection.
            </p>
            <button className="button dark full" disabled={busy}>
              Save changes
            </button>
          </form>
          {editing.status === "failed" && (
            <button
              className="button full"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  fail(
                    (
                      await supabase!.rpc("retry_garment", {
                        target_garment: editing.id,
                      })
                    ).error,
                  );
                  await loadMember(user!);
                  setEditing(null);
                  notify("Cutout queued for another attempt.");
                })
              }
            >
              <RefreshCw size={15} /> Retry cutout
            </button>
          )}
          <p className="small muted">
            Deleting a piece also makes it unavailable in saved looks. Published
            image exports remain unchanged.
          </p>
          <button
            className="text-button danger"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const paths = [
                  editing.object_path,
                  editing.cutout_path,
                  `${user!.id}/${editing.id}/thumbnail.png`,
                ].filter((p): p is string => !!p);
                fail(
                  (
                    await supabase!
                      .from("garments")
                      .delete()
                      .eq("id", editing.id)
                  ).error,
                );
                fail(
                  (await supabase!.storage.from("wardrobe").remove(paths))
                    .error,
                );
                await loadMember(user!);
                setEditing(null);
              })
            }
          >
            <Trash2 size={15} /> Delete garment
          </button>
        </Modal>
      )}
      {pendingPublish && (
        <Modal
          title="Share your point of view."
          onClose={() => setPendingPublish(null)}
        >
          <p>
            This publishes a flattened lookbook image, your handle, and any
            selected event title to the public Lookbooks page. Your original
            wardrobe photos stay private.
          </p>
          <p className="muted">
            Only publish images you have permission to share. You can unpublish
            later; downloaded copies cannot be recalled.
          </p>
          <button
            className="button dark full"
            disabled={busy}
            onClick={confirmPublish}
          >
            {busy ? "Publishing…" : "Publish publicly"}
          </button>
        </Modal>
      )}
      {accountOpen && user && (
        <Modal title="Your membership." onClose={() => setAccountOpen(false)}>
          <p>{user.email}</p>
          <p className="muted">Private wardrobe. Personal perspective.</p>
          {user.app_metadata.role === "admin" && (
            <button
              className="button full"
              onClick={() => {
                setPage("Admin");
                setAccountOpen(false);
              }}
            >
              Manage events
            </button>
          )}
          <button
            className="button full"
            onClick={() =>
              run(async () => {
                fail((await supabase!.auth.signOut()).error);
                localStorage.removeItem("vb-draft");
                localStorage.removeItem("vb-draft-title");
                localStorage.removeItem("vb-draft-event");
                setStudio({
                  key: crypto.randomUUID(),
                  scene: emptyScene,
                  title: "",
                  event: "",
                  id: "",
                });
                setAccountOpen(false);
                setPage("Discover");
              })
            }
          >
            <LogOut size={16} /> Sign out
          </button>
          <details className="account-delete">
            <summary>Delete account and personal data</summary>
            <p className="small">
              Permanently removes your wardrobe, looks, publications, and
              reservations. This cannot be undone. Type DELETE to confirm.
            </p>
            <label>
              Confirmation
              <input
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
              />
            </label>
            <button
              className="button danger"
              disabled={busy || deleteConfirmation !== "DELETE"}
              onClick={() =>
                run(async () => {
                  const session = (await supabase!.auth.getSession()).data
                    .session;
                  const response = await fetch("/api/account", {
                    method: "DELETE",
                    headers: {
                      Authorization: `Bearer ${session?.access_token}`,
                    },
                  });
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error);
                  await supabase!.auth.signOut();
                  localStorage.removeItem("vb-draft");
                  localStorage.removeItem("vb-draft-title");
                  localStorage.removeItem("vb-draft-event");
                  setAccountOpen(false);
                  setPage("Discover");
                  await loadLookbooks();
                  notify("Your account and personal data have been deleted.");
                })
              }
            >
              Permanently delete account
            </button>
          </details>
        </Modal>
      )}
    </>
  );
}
function Admin({
  events,
  refresh,
  notify,
}: {
  events: FashionEvent[];
  refresh: () => Promise<void>;
  notify: (text: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<FashionEvent | null>(null);
  return (
    <section className="page inner-page">
      <p className="eyebrow">CURATOR WORKSPACE</p>
      <h1>Manage the calendar.</h1>
      <div className="admin-layout">
        <form
          key={edit?.id || "new"}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const data = new FormData(e.currentTarget);
            const form = e.currentTarget;
            try {
              const row = {
                title: data.get("title"),
                city: data.get("city"),
                venue: data.get("venue"),
                category: data.get("category"),
                starts_at: new Date(
                  String(data.get("starts_at")),
                ).toISOString(),
                capacity: Number(data.get("capacity")),
                description: data.get("description"),
                dress_code: data.get("dress_code"),
                image: data.get("image") || "/images/studio.jpg",
                published: data.get("published") === "on",
                demo: false,
              };
              fail(
                (edit
                  ? await supabase!.from("events").update(row).eq("id", edit.id)
                  : await supabase!.from("events").insert(row)
                ).error,
              );
              await refresh();
              setEdit(null);
              form.reset();
              notify("Event saved.");
            } catch (error) {
              notify(
                error instanceof Error
                  ? error.message
                  : "Could not save event.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2>{edit ? "Edit event" : "Create an event"}</h2>
          {(["title", "city", "venue", "dress_code"] as const).map((field) => (
            <label key={field}>
              {field.replace("_", " ")}
              <input
                name={field}
                required
                maxLength={200}
                defaultValue={edit?.[field]}
              />
            </label>
          ))}
          <label>
            Description
            <textarea
              name="description"
              required
              maxLength={2000}
              defaultValue={edit?.description}
            />
          </label>
          <label>
            Category
            <select
              aria-label="Category"
              name="category"
              defaultValue={edit?.category}
            >
              {["Runway", "Exhibition", "Pop-up"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Start date and time (your local timezone)
            <input
              name="starts_at"
              type="datetime-local"
              required
              defaultValue={
                edit
                  ? new Date(
                      new Date(edit.starts_at).getTime() -
                        new Date(edit.starts_at).getTimezoneOffset() * 60000,
                    )
                      .toISOString()
                      .slice(0, 16)
                  : ""
              }
            />
          </label>
          <label>
            Capacity
            <input
              name="capacity"
              type="number"
              min={1}
              max={100000}
              required
              defaultValue={edit?.capacity || 100}
            />
          </label>
          <label>
            Cover image URL
            <input
              name="image"
              placeholder="https://… or /images/studio.jpg"
              defaultValue={edit?.image}
            />
          </label>
          <label className="checkbox">
            <input
              name="published"
              type="checkbox"
              defaultChecked={edit?.published}
            />{" "}
            Publish event
          </label>
          <button className="button dark" disabled={busy}>
            Save event
          </button>
          {edit && (
            <button
              type="button"
              className="text-button"
              onClick={() => setEdit(null)}
            >
              Cancel editing
            </button>
          )}
        </form>
        <div>
          <h2>Managed events</h2>
          {events.map((e) => (
            <button
              className="admin-event"
              key={e.id}
              onClick={() => setEdit(e)}
            >
              <strong>{e.title}</strong>
              <span>
                {e.published ? "Published" : "Draft"} ·{" "}
                {e.capacity - e.available} reserved / {e.capacity} capacity
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
