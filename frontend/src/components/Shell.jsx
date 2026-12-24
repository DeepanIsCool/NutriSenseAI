/** The frame around every page: name, navigation, an optional note, content and footer. */
import React, { useRef } from "react";

export const SOURCE_URL = "https://github.com/DeepanIsCool/NutriSenseAI";

export default function Shell({ pages = [], view, note, action, children }) {
  const main = useRef(null);

  // Following the link would put its own hash in the address, where the open page is kept.
  const skip = (event) => {
    event.preventDefault();
    main.current.focus();
  };

  return (
    <>
      <a href="#main-content" className="skip-link" onClick={skip}>
        Skip to the content
      </a>
      <header className="top">
        <span className="brand">NutriSense AI</span>
        {pages.length > 0 && (
          <nav aria-label="Main">
            {pages.map((page) => (
              <a key={page.id} href={`#${page.id}`} aria-current={view === page.id ? "page" : undefined}>
                {page.label}
              </a>
            ))}
          </nav>
        )}
        {action && <div className="top-action">{action}</div>}
      </header>
      {note && <div className="note">{note}</div>}
      <main id="main-content" ref={main} tabIndex={-1}>
        {children}
      </main>
      <footer className="foot">
        <a href={SOURCE_URL}>Source code</a>
      </footer>
    </>
  );
}
