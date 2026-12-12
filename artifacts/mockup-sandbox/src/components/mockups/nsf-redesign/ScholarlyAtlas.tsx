import { useMemo, useState } from "react";
import "./_atlas.css";
import {
  Activity, ArrowUp, ArrowUpRight, Bookmark, Check, ChevronDown,
  ChevronRight, Clock3, Download, ExternalLink, FlaskConical, Filter, MapPin,
  Menu, RefreshCw, Search, SlidersHorizontal, Sparkles, University, UserRound, X,
} from "lucide-react";

type Grant = {
  id: string;
  title: string;
  pi: string;
  institution: string;
  city: string;
  state: string;
  date: string;
  dateValue: string;
  amount: number;
  years: number;
  discipline: string;
  cfda: string;
  program: string;
  abstract: string;
  isNew?: boolean;
};

const grants: Grant[] = [
  {
    id: "2600006",
    title: "Collaborative Research: SCH: Intelligent Endoscopic Tactile Gel-Sensors for High-Resolution Visual and Physical Tissue Perception",
    pi: "Yu She", institution: "Purdue University", city: "West Lafayette", state: "IN",
    date: "Dec 11, 2026", dateValue: "2026-12-11", amount: 281250, years: 4,
    discipline: "Computer & Information Science", cfda: "47.070", program: "NSF Priority Area Co-funding", isNew: true,
    abstract: "This project develops a soft, transparent tactile gel sensor that gives endoscopic systems a richer understanding of tissue. By combining high-resolution visual information with physical interaction, the work aims to improve how clinicians detect subtle subsurface abnormalities and navigate delicate procedures.",
  },
  {
    id: "2617066",
    title: "Collaborative Research: CPS-FR: Photon-to-Action Learning for Resilient Autonomy under Poor Visibility",
    pi: "Akshat Dave", institution: "SUNY at Stony Brook", city: "Stony Brook", state: "NY",
    date: "Dec 11, 2026", dateValue: "2026-12-11", amount: 399999, years: 3,
    discipline: "Computer & Information Science", cfda: "47.070", program: "Cyber-Physical Systems", isNew: true,
    abstract: "Robots responding to disasters must make reliable decisions amid smoke, fog, dust, and dense vegetation. This research connects photon-level sensing to action-oriented learning, building resilient autonomous systems that can interpret uncertain environments and adapt in real time.",
  },
  {
    id: "2706647",
    title: "Travel: Oregon Programming Languages Summer School — Types, Proofs, Verification, and Machine Learning",
    pi: "Zena Ariola", institution: "University of Oregon Eugene", city: "Eugene", state: "OR",
    date: "Dec 11, 2026", dateValue: "2026-12-11", amount: 25000, years: 1,
    discipline: "Computer & Information Science", cfda: "47.070", program: "Software & Hardware Foundation", isNew: true,
    abstract: "This award supports student participation in the Oregon Programming Languages Summer School. The program brings together foundational ideas in types, proofs, verification, and machine learning, building a stronger interdisciplinary community in programming language research.",
  },
  {
    id: "2600008",
    title: "Collaborative Research: Single-Cell Multi-Omic Mapping of Plant Root Microbiome Resilience Under Drought Stress",
    pi: "Wei Li", institution: "SUNY at Stony Brook", city: "Stony Brook", state: "NY",
    date: "Dec 09, 2026", dateValue: "2026-12-09", amount: 645000, years: 4,
    discipline: "Biological Sciences", cfda: "47.074", program: "Integrative Organismal Systems",
    abstract: "The team will map plant root and microbial responses to drought at single-cell resolution. Integrating genomic, transcriptomic, and environmental measures will reveal how below-ground communities help plants withstand water stress and inform future resilience strategies.",
  },
  {
    id: "2604192",
    title: "CAREER: Topological Quantum Error Correction in Reconfigurable Neutral-Atom Arrays",
    pi: "Elena Rostova", institution: "Massachusetts Institute of Technology", city: "Cambridge", state: "MA",
    date: "Dec 06, 2026", dateValue: "2026-12-06", amount: 850000, years: 5,
    discipline: "Physical Sciences", cfda: "47.049", program: "Quantum Information Science",
    abstract: "This CAREER project studies topological approaches to quantum error correction using programmable neutral-atom arrays. The research pairs new theory with experimental platforms while creating learning experiences that connect quantum information science with the next generation of researchers.",
  },
  {
    id: "2603810",
    title: "MRI: Acquisition of a High-Field Cryogenic Scanning Tunneling Microscope for 2D Heterostructure Synthesis",
    pi: "Marcus Vance", institution: "Georgia Institute of Technology", city: "Atlanta", state: "GA",
    date: "Dec 03, 2026", dateValue: "2026-12-03", amount: 1120000, years: 3,
    discipline: "Engineering", cfda: "47.041", program: "Major Research Instrumentation",
    abstract: "A high-field cryogenic scanning tunneling microscope will enable precise characterization of two-dimensional heterostructures. The shared instrument will support research into emergent electronic behavior and broaden access to advanced materials capabilities across a multidisciplinary user community.",
  },
];

const disciplines = ["All disciplines", "Computer & Information Science", "Biological Sciences", "Engineering", "Physical Sciences"];
const programs = ["I-Corps", "IUSE", "Secure & Trustworthy Cyberspace", "SBIR Phase I", "Software & Hardware Foundation", "Robust Intelligence", "HCC-Human-Centered Computing", "Major Research Instrumentation"];
const currency = (amount: number) => `$${amount.toLocaleString("en-US")}`;

export function ScholarlyAtlas() {
  const [query, setQuery] = useState("");
  const [discipline, setDiscipline] = useState("All disciplines");
  const [sortBy, setSortBy] = useState("date");
  const [program, setProgram] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [selected, setSelected] = useState<Grant | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState("");
  const [nav, setNav] = useState("Dashboard");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const items = grants.filter((g) => {
      const textMatch = !needle || `${g.title} ${g.pi} ${g.institution} ${g.id} ${g.program} ${g.discipline}`.toLowerCase().includes(needle);
      return textMatch
        && (discipline === "All disciplines" || g.discipline === discipline)
        && (!program || g.program.toLowerCase().includes(program.toLowerCase()))
        && (!stateFilter || g.state === stateFilter)
        && (!fromDate || g.dateValue >= fromDate)
        && (!toDate || g.dateValue <= toDate)
        && (!minAmount || g.amount >= Number(minAmount))
        && (!maxAmount || g.amount <= Number(maxAmount));
    });
    return items.sort((a, b) => {
      if (sortBy === "amount") return b.amount - a.amount;
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "institution") return a.institution.localeCompare(b.institution);
      return b.dateValue.localeCompare(a.dateValue) || b.id.localeCompare(a.id);
    });
  }, [query, discipline, program, stateFilter, fromDate, toDate, minAmount, maxAmount, sortBy]);

  const toggleSaved = (id: string) => setSaved((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  const toggleExpanded = (id: string) => setExpanded((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  const clearFilters = () => {
    setQuery(""); setDiscipline("All disciplines"); setProgram(""); setStateFilter("");
    setFromDate(""); setToDate(""); setMinAmount(""); setMaxAmount("");
  };
  const exportCsv = () => {
    const header = ["Award ID", "Title", "PI", "Institution", "City", "State", "Award date", "Amount", "Years", "Discipline", "Program"];
    const rows = filtered.map((g) => [g.id, g.title, g.pi, g.institution, g.city, g.state, g.date, g.amount, g.years, g.discipline, g.program]);
    const csv = [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.download = "nsf-awards.csv";
    link.click();
    URL.revokeObjectURL(link.href);
    setNotice(`${filtered.length} awards exported to CSV`);
    window.setTimeout(() => setNotice(""), 2600);
  };
  const refreshData = () => {
    setRefreshing(true);
    window.setTimeout(() => { setRefreshing(false); setNotice("Award index is up to date"); window.setTimeout(() => setNotice(""), 2600); }, 800);
  };

  return (
    <main className="atlas atlas-grain min-h-screen">
      <header className="relative z-10 border-b border-[#d9ded4] bg-[#faf9f4]/95">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-5 px-5 py-4 lg:px-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center bg-[#1c5753] text-[#f5f2e9]">
              <FlaskConical size={21} strokeWidth={1.7} />
            </div>
            <div>
              <div className="atlas-display text-[21px] leading-none tracking-[-.03em]">NSF Grants Tracker</div>
              <div className="atlas-mono mt-1 text-[9px] uppercase tracking-[.17em] text-[#697876]">Research intelligence · Since 1950</div>
            </div>
          </div>
          <div className="hidden items-center gap-1 md:flex">
            <span className="mr-5 flex items-center gap-2 text-[11px] text-[#697876]"><span className="h-1.5 w-1.5 rounded-full bg-[#56836e]" /> Federal award data · synced 30m ago</span>
            <button onClick={() => setNav("Sign In")} className="px-3 py-2 text-sm text-[#425653] transition hover:text-[#1c5753]">Sign in</button>
            <button onClick={() => setNav("Pricing")} className="ml-1 border border-[#1c5753] px-4 py-2 text-sm font-semibold text-[#1c5753] transition hover:bg-[#1c5753] hover:text-[#faf9f4]">Pricing <ArrowUpRight className="ml-1 inline h-3.5 w-3.5" /></button>
          </div>
          <button className="rounded-sm p-2 text-[#1c5753] md:hidden" onClick={() => setFiltersOpen((open) => !open)} aria-label="Toggle navigation"><Menu size={20} /></button>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-7 lg:px-10 lg:pt-9">
        <nav className="atlas-enter mb-7 flex flex-wrap items-center gap-x-7 gap-y-2 border-b border-[#d9ded4] pb-3">
          {[
            { name: "Dashboard", icon: Activity },
            { name: "Demo AI Agent", icon: Sparkles },
            { name: "My AI Tracker Agent", icon: Bookmark },
          ].map(({ name, icon: Icon }) => (
            <button key={name} onClick={() => setNav(name)} className={`relative flex items-center gap-2 pb-1 text-sm transition ${nav === name ? "font-semibold text-[#1c5753] after:absolute after:-bottom-[13px] after:left-0 after:right-0 after:h-[2px] after:bg-[#1c5753]" : "text-[#697876] hover:text-[#1c5753]"}`}>
              <Icon size={15} strokeWidth={1.8} />{name}
            </button>
          ))}
          <span className="ml-auto hidden items-center gap-2 text-[11px] text-[#8a948d] sm:flex"><Clock3 size={13} /> Data refreshed 30m ago</span>
        </nav>

        <section className="atlas-enter mb-7 grid gap-7 border-b border-[#cfd6ca] pb-7 lg:grid-cols-[1fr_330px] lg:items-end">
          <div>
            <p className="atlas-mono mb-2 text-[10px] uppercase tracking-[.2em] text-[#8a6b42]">National Science Foundation · Awards index</p>
            <h1 className="atlas-display max-w-3xl text-[40px] leading-[1.02] tracking-[-.04em] sm:text-[52px]">Find the work shaping<br className="hidden sm:block" /> what comes next.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#697876]">Explore federal research awards by investigator, institution, program, or scientific field.</p>
          </div>
          <button onClick={refreshData} disabled={refreshing} className="flex h-11 items-center justify-center gap-2 border border-[#bdc9be] bg-[#f8f7f0] px-4 text-sm font-medium text-[#1c5753] transition hover:border-[#1c5753] disabled:opacity-60">
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />{refreshing ? "Refreshing index…" : "Refresh data"}
          </button>
        </section>

        <section className="atlas-enter-delay mb-6 border border-[#cfd6ca] bg-[#faf9f4] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.17em] text-[#697876]"><Search size={14} className="text-[#1c5753]" /> Search the award record</div>
          <div className="mt-3 flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#81908a]" size={18} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try a research topic, investigator, or university…" className="h-[52px] w-full border border-[#d9ded4] bg-[#fffefa] pl-12 pr-4 text-sm text-[#182c30] outline-none transition placeholder:text-[#9aa29c] focus:border-[#1c5753] focus:ring-2 focus:ring-[#1c5753]/10" />
            </div>
            <button onClick={() => setFiltersOpen((open) => !open)} className="flex h-[52px] items-center justify-center gap-2 border border-[#1c5753] bg-[#1c5753] px-7 text-sm font-semibold text-[#faf9f4] transition hover:bg-[#143f3d]"><Search size={16} /> Search awards</button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="atlas-mono mr-1 text-[9px] uppercase tracking-[.13em] text-[#8b9790]">Explore by field</span>
            {disciplines.map((item) => (
              <button key={item} onClick={() => setDiscipline(item)} className={`rounded-full border px-3 py-1.5 text-[11px] transition ${discipline === item ? "border-[#1c5753] bg-[#1c5753] text-[#fffefa]" : "border-[#d3dbd1] text-[#53645f] hover:border-[#1c5753] hover:text-[#1c5753]"}`}>{item}</button>
            ))}
          </div>
        </section>

        <section className="mb-8 grid grid-cols-2 border-y border-[#cfd6ca] bg-[#edece2] sm:grid-cols-4">
          {[
            { value: "37,625", label: "Total grants", note: "Across active programs" },
            { value: "$20.15B", label: "Total funding", note: "Obligated award value" },
            { value: "3,485", label: "Institutions", note: "U.S. research community" },
            { value: "54", label: "New this month", note: "Awards in last 30 days" },
          ].map((stat, index) => <div key={stat.label} className={`px-4 py-5 sm:px-6 ${index !== 3 ? "border-r border-[#d2d8cd]" : ""} ${index > 1 ? "border-t border-[#d2d8cd] sm:border-t-0" : ""}`}>
            <div className="atlas-display text-[31px] leading-none tracking-[-.04em] text-[#1c5753]">{stat.value}</div>
            <div className="mt-2 text-[12px] font-semibold text-[#263d3d]">{stat.label}</div>
            <div className="mt-1 text-[10px] text-[#81908a]">{stat.note}</div>
          </div>)}
        </section>

        <section className="mb-8 grid overflow-hidden border border-[#c6d0c4] bg-[#1c5753] md:grid-cols-[1fr_auto]">
          <div className="relative px-6 py-6 sm:px-8">
            <div className="absolute right-7 top-2 hidden select-none font-serif text-[104px] leading-none text-[#f5f2e9]/[.07] md:block">∑</div>
            <div className="atlas-mono mb-2 flex items-center gap-2 text-[9px] uppercase tracking-[.19em] text-[#c7d9c9]"><Sparkles size={13} /> From discovery to direction</div>
            <h2 className="atlas-display text-[27px] leading-tight text-[#fbf8ef]">Let an AI agent follow the questions that matter.</h2>
            <p className="mt-2 max-w-2xl text-[12px] leading-5 text-[#d3e0d4]">Track new awards, investigator activity, and program signals across your research interests. Your next funding lead, without another weekly search.</p>
          </div>
          <button onClick={() => setNav("My AI Tracker Agent")} className="flex items-center justify-center gap-3 border-t border-[#5b8179] px-7 py-4 text-sm font-semibold text-[#faf5e9] transition hover:bg-[#143f3d] md:border-l md:border-t-0">
            Set up your tracker <ChevronRight size={16} />
          </button>
        </section>

        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="atlas-mono mb-1 text-[9px] uppercase tracking-[.18em] text-[#8b9790]">Latest from the index</p>
            <h2 className="atlas-display text-[30px] tracking-[-.025em]">Recent NSF awards</h2>
            <p className="mt-1 text-[12px] text-[#697876]">Showing {filtered.length} of 37,625 records in this preview</p>
          </div>
          <button onClick={() => setFiltersOpen((open) => !open)} className="flex items-center gap-2 border border-[#cbd4c9] bg-[#faf9f4] px-3 py-2 text-xs text-[#53645f] lg:hidden"><SlidersHorizontal size={14} /> Filters</button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[252px_1fr]">
          <aside className={`${filtersOpen ? "block" : "hidden"} h-fit border border-[#d4dbd0] bg-[#faf9f4] lg:block`}>
            <div className="flex items-center justify-between border-b border-[#d9ded4] px-4 py-3">
              <div className="flex items-center gap-2 text-[12px] font-semibold"><Filter size={14} className="text-[#1c5753]" /> Refine awards</div>
              <button onClick={clearFilters} className="text-[10px] text-[#8a6b42] hover:underline">Clear all</button>
            </div>
            <div className="space-y-5 p-4">
              <label className="block">
                <span className="mb-2 block text-[10px] font-semibold uppercase tracking-[.1em] text-[#75827b]">Award date range</span>
                <span className="grid grid-cols-2 gap-2">
                  <input aria-label="From date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="min-w-0 border border-[#d9ded4] bg-[#fffefa] px-2 py-2 text-[10px] text-[#425653] outline-none focus:border-[#1c5753]" />
                  <input aria-label="To date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="min-w-0 border border-[#d9ded4] bg-[#fffefa] px-2 py-2 text-[10px] text-[#425653] outline-none focus:border-[#1c5753]" />
                </span>
              </label>
              <label className="block">
                <span className="mb-2 block text-[10px] font-semibold uppercase tracking-[.1em] text-[#75827b]">Fund program</span>
                <span className="relative block">
                  <select value={program} onChange={(e) => setProgram(e.target.value)} className="w-full appearance-none border border-[#d9ded4] bg-[#fffefa] px-3 py-2.5 pr-8 text-xs text-[#425653] outline-none focus:border-[#1c5753]">
                    <option value="">All fund programs</option>
                    {programs.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select><ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-3 text-[#7e8b85]" />
                </span>
              </label>
              <div>
                <span className="mb-2 block text-[10px] font-semibold uppercase tracking-[.1em] text-[#75827b]">Funding amount</span>
                <div className="grid grid-cols-2 gap-2">
                  <label className="relative"><span className="absolute left-2.5 top-2 text-[11px] text-[#9aa29c]">$</span><input aria-label="Minimum funding" type="number" min="0" placeholder="Min" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} className="w-full border border-[#d9ded4] bg-[#fffefa] py-2 pl-6 pr-2 text-xs outline-none focus:border-[#1c5753]" /></label>
                  <label className="relative"><span className="absolute left-2.5 top-2 text-[11px] text-[#9aa29c]">$</span><input aria-label="Maximum funding" type="number" min="0" placeholder="Max" value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} className="w-full border border-[#d9ded4] bg-[#fffefa] py-2 pl-6 pr-2 text-xs outline-none focus:border-[#1c5753]" /></label>
                </div>
              </div>
              <label className="block">
                <span className="mb-2 block text-[10px] font-semibold uppercase tracking-[.1em] text-[#75827b]">State</span>
                <span className="relative block">
                  <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="w-full appearance-none border border-[#d9ded4] bg-[#fffefa] px-3 py-2.5 pr-8 text-xs text-[#425653] outline-none focus:border-[#1c5753]">
                    <option value="">All states</option>
                    {Array.from(new Set(grants.map((g) => g.state))).sort().map((st) => <option key={st} value={st}>{st}</option>)}
                  </select><ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-3 text-[#7e8b85]" />
                </span>
              </label>
              <div className="border-t border-[#e3e6dd] pt-3">
                <div className="flex items-center gap-2 text-[10px] text-[#86928a]"><Check size={13} className="text-[#57856f]" /> Data from the NSF public awards API</div>
              </div>
            </div>
          </aside>

          <section className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border border-[#d4dbd0] bg-[#faf9f4] px-4 py-3">
              <div className="flex items-center gap-2 text-[11px] text-[#697876]"><span className="atlas-mono text-[#1c5753]">{String(filtered.length).padStart(2, "0")}</span> matching awards</div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-[#86928a]">Sort by</span>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="border-0 bg-transparent pr-5 text-[11px] font-semibold text-[#425653] outline-none">
                  <option value="date">Award date</option><option value="amount">Funding amount</option><option value="title">Title</option><option value="institution">Institution</option>
                </select>
                <button onClick={exportCsv} className="ml-1 flex items-center gap-1.5 border border-[#cbd4c9] px-2.5 py-1.5 text-[10px] font-semibold text-[#425653] transition hover:border-[#1c5753] hover:text-[#1c5753]"><Download size={13} /> Export CSV</button>
              </div>
            </div>

            <div className="space-y-3">
              {filtered.map((grant) => {
                const isExpanded = expanded.includes(grant.id);
                const isSaved = saved.includes(grant.id);
                return <article key={grant.id} className="group border border-[#d4dbd0] bg-[#faf9f4] transition-colors hover:border-[#9eb3a2]">
                  <div className="flex flex-col gap-4 p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          {grant.isNew && <span className="border border-[#d8c6a8] bg-[#f5eddf] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[.12em] text-[#8a6337]">New award</span>}
                          <span className="atlas-mono text-[10px] text-[#87918a]">NSF #{grant.id}</span>
                        </div>
                        <button onClick={() => setSelected(grant)} className="atlas-display text-left text-[21px] leading-[1.2] tracking-[-.015em] text-[#1b3032] transition hover:text-[#1c5753] sm:text-[23px]">{grant.title}</button>
                      </div>
                      <button onClick={() => toggleSaved(grant.id)} aria-label={isSaved ? "Remove saved award" : "Save award"} className={`shrink-0 border p-2 transition ${isSaved ? "border-[#1c5753] bg-[#e7efe7] text-[#1c5753]" : "border-[#d9ded4] text-[#84918a] hover:border-[#1c5753] hover:text-[#1c5753]"}`}><Bookmark size={16} fill={isSaved ? "currentColor" : "none"} /></button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-[#e6e8df] py-2.5 text-[11px] text-[#60716b]">
                      <span className="flex items-center gap-1.5"><UserRound size={13} className="text-[#8a6b42]" />{grant.pi}</span>
                      <span className="flex items-center gap-1.5"><University size={13} className="text-[#8a6b42]" />{grant.institution}</span>
                      <span className="flex items-center gap-1.5"><MapPin size={13} className="text-[#8a6b42]" />{grant.city}, {grant.state}</span>
                      <span className="atlas-mono flex items-center gap-1.5 text-[10px]"><Clock3 size={12} />{grant.date}</span>
                    </div>
                    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                      <div className="max-w-3xl">
                        <p className={`text-[12px] leading-[1.75] text-[#596b65] ${!isExpanded ? "line-clamp-2" : ""}`}>{grant.abstract}</p>
                        <button onClick={() => toggleExpanded(grant.id)} className="mt-1.5 text-[10px] font-semibold text-[#1c5753] hover:underline">{isExpanded ? "Collapse abstract" : "Expand abstract"}</button>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="border border-[#d5dfd5] bg-[#eff2e9] px-2 py-1 text-[9px] font-medium text-[#47645b]">{grant.discipline}</span>
                          <span className="text-[9px] text-[#87918a]">{grant.program}</span>
                          <span className="atlas-mono text-[9px] text-[#9aa29c]">CFDA {grant.cfda}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-5 border-t border-[#e6e8df] pt-3 md:block md:border-0 md:pt-0 md:text-right">
                        <div><div className="atlas-display text-[24px] leading-none text-[#1c5753]">{currency(grant.amount)}</div><div className="mt-1 text-[10px] text-[#829088]">{grant.years} year{grant.years === 1 ? "" : "s"} · total award</div></div>
                        <button onClick={() => setSelected(grant)} className="flex items-center gap-1.5 text-[10px] font-semibold text-[#53645f] transition hover:text-[#1c5753] md:ml-auto md:mt-3">View award details <ArrowUpRight size={13} /></button>
                      </div>
                    </div>
                  </div>
                </article>;
              })}
              {filtered.length === 0 && <div className="border border-dashed border-[#bdc9be] bg-[#faf9f4] px-6 py-14 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#e9eee5] text-[#1c5753]"><Search size={19} /></div>
                <h3 className="atlas-display mt-4 text-[22px]">No awards in this part of the atlas.</h3>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[#75827b]">Try broadening your date range or clearing a filter to see more records.</p>
                <button onClick={clearFilters} className="mt-4 border border-[#1c5753] px-4 py-2 text-xs font-semibold text-[#1c5753] hover:bg-[#1c5753] hover:text-white">Clear all filters</button>
              </div>}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#d4dbd0] pt-3 text-[10px] text-[#829088]">
              <span>Previewing the most recently indexed awards</span><button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex items-center gap-1 hover:text-[#1c5753]">Back to top <ArrowUp size={12} /></button>
            </div>
          </section>
        </div>
        <footer className="mt-12 flex flex-col justify-between gap-3 border-t border-[#cfd6ca] pt-4 text-[10px] text-[#87918a] sm:flex-row">
          <span>NSF Grants Tracker <span className="mx-1 text-[#c2c9be]">/</span> Public award records, made legible.</span>
          <span className="atlas-mono">INDEX STATUS <span className="text-[#56836e]">● LIVE</span> · UPDATED 30M AGO</span>
        </footer>
      </div>

      {notice && <div role="status" className="fixed bottom-5 right-5 z-50 flex items-center gap-2 border border-[#bbcabd] bg-[#faf9f4] px-4 py-3 text-xs text-[#1c5753] shadow-lg"><Check size={15} />{notice}</div>}
      {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102625]/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
        <div role="dialog" aria-modal="true" aria-labelledby="award-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#cbd4c9] bg-[#faf9f4] shadow-2xl">
          <div className="flex items-start justify-between border-b border-[#d9ded4] px-6 py-5">
            <div><p className="atlas-mono mb-2 text-[9px] uppercase tracking-[.17em] text-[#8a6b42]">National Science Foundation · Award record</p><span className="atlas-mono text-[10px] text-[#77867e]">#{selected.id} · CFDA {selected.cfda}</span></div>
            <button onClick={() => setSelected(null)} aria-label="Close award details" className="p-1 text-[#697876] hover:text-[#1c5753]"><X size={19} /></button>
          </div>
          <div className="px-6 py-6">
            <h2 id="award-title" className="atlas-display text-[29px] leading-tight tracking-[-.025em]">{selected.title}</h2>
            <div className="mt-5 grid grid-cols-2 gap-px border border-[#d9ded4] bg-[#d9ded4] sm:grid-cols-4">
              {[["Award amount", currency(selected.amount)], ["Duration", `${selected.years} years`], ["Award date", selected.date], ["Program", selected.program]].map(([label, value]) => <div key={label} className="bg-[#f6f5ed] p-3"><div className="atlas-mono text-[8px] uppercase tracking-[.1em] text-[#8b9790]">{label}</div><div className="mt-1 text-[11px] font-semibold text-[#263d3d]">{value}</div></div>)}
            </div>
            <h3 className="atlas-mono mt-6 text-[9px] uppercase tracking-[.17em] text-[#8a6b42]">Project abstract</h3>
            <p className="mt-2 text-[13px] leading-7 text-[#596b65]">{selected.abstract}</p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#e3e6dd] pt-4 text-[11px] text-[#60716b]">
              <span className="flex items-center gap-1.5"><UserRound size={13} /> Principal Investigator: {selected.pi}</span>
              <span className="flex items-center gap-1.5"><University size={13} /> {selected.institution}</span>
              <span className="flex items-center gap-1.5"><MapPin size={13} /> {selected.city}, {selected.state}</span>
            </div>
            <div className="mt-6 flex justify-between">
              <button onClick={() => toggleSaved(selected.id)} className="flex items-center gap-2 border border-[#cbd4c9] px-3 py-2 text-xs font-semibold text-[#1c5753] hover:bg-[#e9eee5]"><Bookmark size={14} fill={saved.includes(selected.id) ? "currentColor" : "none"} />{saved.includes(selected.id) ? "Saved to library" : "Save award"}</button>
              <button onClick={() => setSelected(null)} className="flex items-center gap-2 bg-[#1c5753] px-4 py-2 text-xs font-semibold text-[#faf9f4] hover:bg-[#143f3d]">Done <ExternalLink size={13} /></button>
            </div>
          </div>
        </div>
      </div>}
    </main>
  );
}
