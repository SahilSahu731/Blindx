export default function NotFound() {
  return (
    <main className="lost">
      <h1>Nobody here.</h1>
      <p className="lead">This page doesn&apos;t exist, but plenty of strangers do.</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="back" href="/">Go to Blindr</a>
    </main>
  );
}
