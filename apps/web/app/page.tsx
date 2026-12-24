import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center bg-[#F7F7F5] p-6 text-center text-[#2D3136]">
      <div className="w-full rounded-2xl border border-[#E6E5E0] bg-white p-8 shadow-xs">
        <p className="text-xs font-medium tracking-widest text-[#3B6E6C] uppercase">
          MiraLabs
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#2D3136]">
          Laundromat Ops
        </h1>
        <p className="mt-2 text-sm text-[#646B73]">
          Branch setup, asset registry, and printable QR operations console.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/admin/branches"
            className="rounded-lg bg-[#3B6E6C] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#315C5A]"
          >
            Open Admin Console
          </Link>
          <Link
            href="/admin/login"
            className="rounded-lg border border-[#E6E5E0] bg-[#F7F7F5] px-5 py-2.5 text-sm font-medium text-[#2D3136] transition hover:bg-[#EFEFEA]"
          >
            Owner Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
