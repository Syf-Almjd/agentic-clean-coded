import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1>Welcome</h1>
      <p><Link href="/register">Create an account</Link></p>
    </main>
  );
}
