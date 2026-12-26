import { useEffect, useLayoutEffect, useRef } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { getMe } from "../api";
import { useAuth } from "../auth/context";
import { useLoad } from "../hooks/useLoad";
import type { MeContext } from "../hooks/useMe";
import { NotificationBell } from "../social";
import { Button } from "./Button";
import { ErrorText } from "./ErrorText";
import { Logo } from "./Logo";

// The page right after joining an event (see WelcomePage).
const WELCOME_PATH = /^\/events\/[^/]+\/welcome$/;

// Top bar around every signed-in page. Loads the database user once and hands
// it to the page; read it there with useMe().
export function Layout() {
  const { signOut, newAccount, clearNewAccount } = useAuth();
  const navigate = useNavigate();
  const { data: me, error, reload } = useLoad(getMe);
  const navRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const { pathname, search } = useLocation();

  // Just signed up: open the allergy survey first, then carry on to wherever
  // they were headed. Waits for `me` so the account row exists. Lives here,
  // not on the sign-up page, because Google sign-in redirects on its own.
  // Skipped on an event's welcome page: signing up from an invite lands there
  // after joining, and it already shows the survey. Sending them to /setup too
  // would show it twice (and "Skip" there would lead back to the welcome copy).
  useEffect(() => {
    if (!newAccount || !me) return;
    clearNewAccount();
    if (pathname === "/setup" || WELCOME_PATH.test(pathname)) return;
    if (me.restrictionsSetAt) return; // already answered
    navigate("/setup", { replace: true, state: { from: pathname + search } });
  }, [newAccount, me, clearNewAccount, navigate, pathname, search]);

  // One orange bar under the nav that slides to the current page's link.
  // Moved with styles directly (no state), measured after each page change
  // and whenever the nav changes size.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const bar = barRef.current;
    if (!nav || !bar) return;
    const place = (animate: boolean) => {
      const active = nav.querySelector<HTMLElement>("a.active");
      if (!active) {
        bar.style.opacity = "0";
        return;
      }
      // Slide only from a visible spot; otherwise just appear in place.
      const slide = animate && bar.style.opacity === "1";
      bar.style.transition = slide ? "" : "none";
      bar.style.width = `${active.offsetWidth}px`;
      bar.style.transform = `translateX(${active.offsetLeft}px)`;
      bar.style.opacity = "1";
    };
    place(true);
    // The observer also fires once right away. Only react to a real size
    // change, or that first call would snap the bar instead of sliding it.
    let width = nav.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (nav.offsetWidth === width) return;
      width = nav.offsetWidth;
      place(false);
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [pathname, me]);

  if (!me) {
    return (
      <main className="page">
        {error ? (
          <>
            <ErrorText>{error}</ErrorText>
            <div className="row">
              <Button onClick={() => void reload()}>Try again</Button>
              <Button variant="secondary" onClick={() => void signOut()}>
                Log out
              </Button>
            </div>
          </>
        ) : (
          <p className="muted">Loading…</p>
        )}
      </main>
    );
  }

  return (
    <>
      <header className="topbar">
        <Logo />
        <div className="topbar-right">
          <nav ref={navRef}>
            <NavLink to="/" end>
              My events
            </NavLink>
            <NavLink to="/profile">Profile</NavLink>
            <button type="button" onClick={() => void signOut()}>
              Log out
            </button>
            <span className="nav-bar" ref={barRef} aria-hidden="true" />
          </nav>
          <div className="topbar-tools">
            <NotificationBell
              onOpen={(n) => {
                if (n.eventId !== null) navigate(`/events/${n.eventId}`);
              }}
            />
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet context={{ me, reloadMe: reload } satisfies MeContext} />
      </main>
    </>
  );
}
