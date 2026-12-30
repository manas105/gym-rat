import Link from 'next/link';

const FEATURES = [
  {
    tag: 'CORE USP',
    title: 'Dynamic Equipment Routing',
    desc: 'When a member’s primary machine is occupied, GYM RAT instantly reroutes them to the best open alternative—no more waiting around on busy floors.',
  },
  {
    tag: 'LIVE OPS',
    title: 'Real-Time Floor Monitor',
    desc: 'Track every station’s occupancy, active sessions, and utilization percentage in real time. Force-release stuck machines or toggle maintenance in one click.',
  },
  {
    tag: 'QR SYSTEM',
    title: 'Printable Machine QR Stickers',
    desc: 'Generate high-contrast QR codes for every piece of equipment, select exact stations to print, and rotate tokens anytime for security.',
  },
  {
    tag: 'COACHING',
    title: 'Workout Plans & Progress',
    desc: 'Build custom exercise catalogs, assign versioned workout plans, and track member streaks, PRs, volume, and 7-day consistency.',
  },
  {
    tag: 'FINANCE',
    title: 'GST Billing & Online Payments',
    desc: 'Gapless financial-year invoices, partial payments, refunds, discount & GST calculation, and server-verified Razorpay checkout ready out of the box.',
  },
  {
    tag: 'MULTI-TENANT',
    title: 'Branches & Role-Based Access',
    desc: 'Isolate gyms and branches cleanly with dedicated access for Super Admins, Owners, Branch Managers, Trainers, and Members.',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Map Your Floor',
    desc: 'Add machines by muscle group, print QR stickers straight from the dashboard, and stick them onto every station.',
  },
  {
    step: '02',
    title: 'Assign Plans & Enroll',
    desc: 'Create membership plans with GST, enroll members, and publish trainer-built workout plans with primary & backup machines.',
  },
  {
    step: '03',
    title: 'Train Without Bottlenecks',
    desc: 'Members scan in, get routed to open equipment automatically, log every set, and keep their streaks alive.',
  },
];

const TIERS = [
  {
    name: 'BASIC',
    tagline: 'Single-studio essentials',
    limits: ['Up to 1 branch', 'Up to 200 members', 'Live floor & QR stickers', 'GST invoicing & ledgers'],
    highlighted: false,
  },
  {
    name: 'PRO',
    tagline: 'Built for growing gyms',
    limits: ['Up to 5 branches', 'Up to 1,000 members', 'Dynamic equipment routing', 'Client progress & PR analytics'],
    highlighted: true,
  },
  {
    name: 'ENTERPRISE',
    tagline: 'Chains & franchises',
    limits: ['Up to 50 branches', 'Up to 10,000 members', 'Full audit logs & RBAC', 'Priority onboarding support'],
    highlighted: false,
  },
];

const FLOOR_PREVIEW = [
  { name: 'Flat Bench Press #1', group: 'CHEST', status: 'IN USE', tone: 'bg-red-500/15 text-red-400 border-red-500/30', meta: '4m ago' },
  { name: 'Incline Dumbbell Bench #2', group: 'CHEST', status: 'RECOMMENDED', tone: 'bg-zinc-100 text-zinc-950 border-white', meta: 'Open now' },
  { name: 'Lat Pulldown #1', group: 'BACK', status: 'OPEN', tone: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30', meta: 'Ready' },
  { name: 'Leg Press #3', group: 'LEGS', status: 'MAINTENANCE', tone: 'bg-amber-500/15 text-amber-400 border-amber-500/30', meta: 'Cable check' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#08080a] text-zinc-100 selection:bg-red-600 selection:text-white">
      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-zinc-800/80 bg-[#08080a]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="GYM RAT"
              className="h-9 w-9 rounded-lg object-contain bg-zinc-900 p-0.5 ring-1 ring-red-600/40"
            />
            <span className="text-lg font-black tracking-wider uppercase text-white">
              GYM <span className="text-red-500">RAT</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
            <a href="#features" className="hover:text-white transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition">
              How It Works
            </a>
            <a href="#plans" className="hover:text-white transition">
              Plans
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-red-600/20 hover:bg-red-500 transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-zinc-900">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-red-600/15 blur-[120px]" />

        <div className="relative mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-12 lg:items-center lg:py-28">
          <div className="lg:col-span-7 space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-red-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              Built for Serious Gyms
            </div>

            <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl leading-[1.06]">
              Run Your Gym Floor.{' '}
              <span className="text-red-500">Zero Waiting.</span>
            </h1>

            <p className="max-w-xl text-base sm:text-lg text-zinc-400 leading-relaxed">
              The all-in-one gym operating system with QR-powered live floor
              tracking, smart equipment rerouting, trainer workout plans, client
              progress, and GST billing.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                href="/login"
                className="rounded-xl bg-red-600 px-6 py-3.5 text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-red-600/25 hover:bg-red-500 transition"
              >
                Open Dashboard →
              </Link>
              <a
                href="#how-it-works"
                className="rounded-xl border border-zinc-700 bg-zinc-900/60 px-6 py-3.5 text-sm font-semibold text-zinc-200 hover:border-red-500/60 hover:text-white transition"
              >
                See How It Works
              </a>
            </div>

            <div className="flex flex-wrap gap-8 pt-4 text-xs font-medium uppercase tracking-wider text-zinc-500">
              <div>
                <p className="text-2xl font-black text-white">5s</p>
                <p>Live floor sync</p>
              </div>
              <div>
                <p className="text-2xl font-black text-white">QR</p>
                <p>Instant machine scan</p>
              </div>
              <div>
                <p className="text-2xl font-black text-white">GST</p>
                <p>Compliant invoices</p>
              </div>
            </div>
          </div>

          {/* Floor Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 shadow-2xl shadow-black/70 ring-1 ring-red-600/15">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3.5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-red-500">
                    ● Live Floor Preview
                  </p>
                  <p className="text-sm font-bold text-white mt-0.5">
                    Main Branch · Equipment Queue
                  </p>
                </div>
                <span className="rounded-md bg-zinc-900 px-2.5 py-1 text-xs font-mono font-semibold text-zinc-300 border border-zinc-800">
                  72% busy
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {FLOOR_PREVIEW.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-xl border border-zinc-800/90 bg-zinc-900/60 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {item.name}
                      </p>
                      <p className="text-[11px] font-medium text-zinc-500">
                        {item.group} · {item.meta}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider ${item.tone}`}
                    >
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                <span className="font-bold text-red-400">Auto-Rerouted:</span>{' '}
                Bench Press #1 is occupied. Sending next set to Incline Dumbbell
                Bench #2.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl px-6 py-24">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-red-500">
            Platform Capabilities
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
            Everything your gym needs,{' '}
            <span className="text-zinc-400">nothing it doesn’t.</span>
          </h2>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="group rounded-2xl border border-zinc-800/90 bg-zinc-900/40 p-6 hover:border-red-600/60 hover:bg-zinc-900/80 transition"
            >
              <span className="inline-block rounded bg-red-600/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-red-400">
                {f.tag}
              </span>
              <h3 className="mt-4 text-lg font-bold text-white">{f.title}</h3>
              <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-zinc-900 bg-zinc-950/60"
      >
        <div className="mx-auto max-w-6xl px-6 py-24">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-widest text-red-500">
              How It Works
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              Go live in three steps.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div
                key={s.step}
                className="relative rounded-2xl border border-zinc-800 bg-[#0c0c0f] p-7"
              >
                <p className="font-mono text-3xl font-black text-red-600">
                  {s.step}
                </p>
                <h3 className="mt-4 text-xl font-bold text-white">{s.title}</h3>
                <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="mx-auto max-w-6xl px-6 py-24">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-red-500">
            Plans
          </p>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
            Scale from one floor to fifty.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-2xl border p-7 flex flex-col justify-between ${
                tier.highlighted
                  ? 'border-red-600 bg-gradient-to-b from-red-950/40 to-zinc-950 shadow-xl shadow-red-900/20'
                  : 'border-zinc-800 bg-zinc-900/40'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-black tracking-wider text-white">
                    {tier.name}
                  </h3>
                  {tier.highlighted && (
                    <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      Popular
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-zinc-400">{tier.tagline}</p>

                <ul className="mt-6 space-y-3 text-sm text-zinc-300">
                  {tier.limits.map((limit) => (
                    <li key={limit} className="flex items-center gap-2.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                      {limit}
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/login"
                className={`mt-8 block rounded-xl py-2.5 text-center text-sm font-bold transition ${
                  tier.highlighted
                    ? 'bg-red-600 text-white hover:bg-red-500'
                    : 'border border-zinc-700 text-zinc-200 hover:border-red-500 hover:text-white'
                }`}
              >
                Get Started
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="relative overflow-hidden rounded-3xl border border-red-600/40 bg-gradient-to-r from-red-950 via-[#14090b] to-zinc-950 p-10 sm:p-14">
          <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-2">
              <h2 className="text-3xl font-black tracking-tight text-white">
                Ready to upgrade your gym floor?
              </h2>
              <p className="text-sm sm:text-base text-zinc-300">
                Sign in to manage machines, staff, plans, and GST billing in one
                command center.
              </p>
            </div>
            <Link
              href="/login"
              className="shrink-0 rounded-xl bg-red-600 px-7 py-3.5 text-center text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-red-600/30 hover:bg-red-500 transition"
            >
              Sign In Now →
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-900 bg-black">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-xs text-zinc-500 sm:flex-row">
          <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-zinc-300">
            <span>
              GYM <span className="text-red-500">RAT</span>
            </span>
            <span className="font-normal normal-case text-zinc-600">
              · Strength &amp; Floor OS
            </span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-zinc-300">
              Features
            </a>
            <a href="#plans" className="hover:text-zinc-300">
              Plans
            </a>
            <Link href="/login" className="hover:text-red-400 font-semibold">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
