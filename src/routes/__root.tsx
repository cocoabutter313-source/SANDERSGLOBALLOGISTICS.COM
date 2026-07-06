import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useLocation,
} from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import appCss from "~/styles/app.css?url";

// ── Navigation items ────────────────────────────────────────────────────
const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0h4" />
      </svg>
    ),
  },
  {
    href: "/order-intake",
    label: "Order Intake",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
      </svg>
    ),
  },
  {
    href: "/loads",
    label: "Loads",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 0a2 2 0 012-2h6a2 2 0 012 2v10a2 2 0 01-2 2h-6a2 2 0 01-2-2zm-4 4v-4m0 0V9m0 0a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2h-6a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    href: "/carriers",
    label: "Carriers",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l2-1m0 0l2 1m-2-1v-4h4l2-2m-2 2l2 2m0 0V9m0 4h4a1 1 0 011 1v5a1 1 0 01-1 1h-4a1 1 0 01-1-1v-5zm8 0l-2-1m2 1l2 1m-2-1v-4h-4" />
      </svg>
    ),
  },
  {
    href: "/dispatches",
    label: "Dispatches",
    icon: (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
];

// ── Route ───────────────────────────────────────────────────────────────
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Sanders Global Logistics | SGL Dispatch AI" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  notFoundComponent: () => (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900">404</h1>
        <p className="mt-2 text-gray-600">Page not found</p>
        <Link to="/dashboard" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-500">
          Back to Dashboard
        </Link>
      </div>
    </div>
  ),
  component: RootComponent,
});

function RootComponent() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <RootDocument mobileMenuOpen={mobileMenuOpen} onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)} onCloseMobileMenu={() => setMobileMenuOpen(false)}>
      <Outlet />
    </RootDocument>
  );
}

// ── Sidebar ─────────────────────────────────────────────────────────────
function Sidebar({ onNavClick }: { onNavClick?: () => void }) {
  const { pathname } = useLocation();

  return (
    <aside className="flex flex-col bg-slate-900 text-slate-300">
      {/* Brand */}
      <div className="flex h-16 items-center gap-3 border-b border-slate-700/50 px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
          S
        </div>
        <div className="leading-tight">
          <span className="block text-sm font-semibold text-white">Sanders Global Logistics</span>
          <span className="block text-xs text-slate-400">AI Command Center</span>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 sidebar-scroll">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href || (item.href === "/dashboard" && pathname === "/");
          return (
            <Link
              key={item.href}
              to={item.href}
              onClick={onNavClick}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-indigo-600/15 text-indigo-300"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              {item.icon}
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-700/50 px-4 py-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2 text-xs text-slate-500">
          <span className="status-dot status-dot--active" />
          System Online
        </div>
      </div>
    </aside>
  );
}

// ── Hamburger button ────────────────────────────────────────────────────
function HamburgerButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 md:hidden"
      aria-label="Toggle navigation menu"
    >
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
      </svg>
    </button>
  );
}

// ── Layout ──────────────────────────────────────────────────────────────
function RootDocument({
  children,
  mobileMenuOpen,
  onToggleMobileMenu,
  onCloseMobileMenu,
}: {
  children: ReactNode;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onCloseMobileMenu: () => void;
}) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <div className="flex h-dvh">
          {/* Desktop sidebar — always visible on md+ */}
          <div className="hidden w-64 flex-shrink-0 md:flex">
            <Sidebar />
          </div>

          {/* Mobile sidebar overlay */}
          {mobileMenuOpen && (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 z-30 bg-black/50 md:hidden"
                onClick={onCloseMobileMenu}
              />
              {/* Slide-in sidebar */}
              <div className="fixed left-0 top-0 z-40 h-full w-64 animate-slide-in md:hidden">
                <Sidebar onNavClick={onCloseMobileMenu} />
              </div>
            </>
          )}

          {/* Main content area */}
          <main className="relative flex flex-1 flex-col overflow-auto bg-gray-50">
            {/* Mobile header with hamburger */}
            <div className="sticky top-0 z-20 flex items-center border-b border-gray-200 bg-white/95 backdrop-blur md:hidden">
              <div className="flex items-center gap-3 px-4 py-3">
                <HamburgerButton onClick={onToggleMobileMenu} />
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500 text-xs font-bold text-white">
                    S
                  </div>
                  <span className="text-sm font-semibold text-gray-900">Sanders Global Logistics</span>
                </div>
              </div>
            </div>
            {children}
          </main>
        </div>
        <Scripts />
      </body>
    </html>
  );
}