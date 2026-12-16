import Link from "next/link";

export default function NotFound() {
  return (
    <main className="empty-state">
      <p className="eyebrow">404</p>
      <h1>That page is not here.</h1>
      <p>
        <Link href="/">Back to Lucent</Link>
      </p>
    </main>
  );
}
