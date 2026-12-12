import { useMemo, useState, type ReactNode } from "react";
import "./_workbench.css";
import {
  Activity,
  ArrowDownUp,
  ArrowRight,
  Bell,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  ExternalLink,
  Filter,
  FlaskConical,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";

type Grant = {
  id: string;
  title: string;
  pi: string;
  institution: string;
  city: string;
  state: string;
  date: string;
  amount: number;
  years: number;
  category: string;
  cfda: string;
  program: string;
  isNew?: boolean;
  abstract: string;
  programOfficer: string;
};

const GRANTS: Grant[] = [
  {
    id: "2600006",
    title: "Collaborative Research: SCH: Intelligent Endoscopic Tactile Gel-Sensors for High-Resolution Visual and Physical Tissue Perception",
    pi: "Yu She", institution: "Purdue University", city: "West Lafayette", state: "IN", date: "2026-12-11", amount: 281250, years: 4,
    category: "Computer & Information Science", cfda: "47.070", program: "NSF Priority Area Co-funding", isNew: true,
    abstract: "This project develops an intelligent endoscopic sensing platform that combines high-resolution visual imaging with soft tactile gel sensors. By integrating physical and visual tissue perception, the research aims to improve characterization of subsurface tissue structures and support more precise, data-informed endoscopic procedures. The team will create multimodal sensing methods, validate them in controlled settings, and make resulting tools broadly useful to the research community.",
    programOfficer: "Division of Information and Intelligent Systems",
  },
  {
    id: "2617066",
    title: "Collaborative Research: CPS-FR: Photon-to-Action Learning for Resilient Autonomy under Poor Visibility",
    pi: "Akshat Dave", institution: "SUNY at Stony Brook", city: "Stony Brook", state: "NY", date: "2026-12-11", amount: 399999, years: 3,
    category: "Computer & Information Science", cfda: "47.070", program: "Cyber-Physical Systems", isNew: true,
    abstract: "High-impact missions such as disaster response, firefighting, and search and rescue require robots to operate in low-visibility conditions, including smoke, fog, dust, and dense vegetation. This project investigates photon-to-action learning methods that connect optical sensing with robust autonomous decisions, enabling systems to adapt as visibility changes and maintain reliable operation in challenging environments.",
    programOfficer: "Division of Computer and Network Systems",
  },
  {
    id: "2706647",
    title: "Travel: Oregon Programming Languages Summer School — Types, Proofs, Verification, and Machine Learning",
    pi: "Zena Ariola", institution: "University of Oregon Eugene", city: "Eugene", state: "OR", date: "2026-12-11", amount: 25000, years: 1,
    category: "Computer & Information Science", cfda: "47.070", program: "Software & Hardware Foundation", isNew: true,
    abstract: "This award provides student travel support for the Oregon Programming Languages Summer School. The program brings together early-career researchers to study types, proofs, verification, and machine learning, with a focus on foundational ideas and their application to trustworthy software. Travel support broadens access to this intensive educational opportunity.",
    programOfficer: "Division of Computing and Communication Foundations",
  },
  {
    id: "2600008",
    title: "Collaborative Research: Single-Cell Multi-Omic Mapping of Plant Root Microbiome Resilience Under Drought Stress",
    pi: "Wei Li", institution: "SUNY at Stony Brook", city: "Stony Brook", state: "NY", date: "2026-12-09", amount: 645000, years: 4,
    category: "Biological Sciences", cfda: "47.074", program: "Integrative Organismal Systems",
    abstract: "The research team will map interactions between plant roots and microbial communities during drought using single-cell multi-omic approaches. The project seeks to identify resilient biological pathways and clarify how root-associated organisms contribute to plant stress response. Results will connect molecular-scale measurements to ecosystem-relevant questions and create resources for future comparative studies.",
    programOfficer: "Division of Integrative Organismal Systems",
  },
  {
    id: "2604192",
    title: "CAREER: Topological Quantum Error Correction in Reconfigurable Neutral-Atom Arrays",
    pi: "Elena Rostova", institution: "Massachusetts Institute of Technology", city: "Cambridge", state: "MA", date: "2026-12-06", amount: 850000, years: 5,
    category: "Physical Sciences", cfda: "47.049", program: "Quantum Information Science",
    abstract: "This CAREER project explores topological methods for quantum error correction in reconfigurable neutral-atom arrays. The research will investigate how configurable geometry and control can support robust logical operations, while integrating these ideas into a sustained educational program. The work advances foundational understanding of quantum information science and prepares students to contribute to the field.",
    programOfficer: "Division of Physics",
  },
  {
    id: "2603810",
    title: "MRI: Acquisition of a High-Field Cryogenic Scanning Tunneling Microscope for 2D Heterostructure Synthesis",
    pi: "Marcus Vance", institution: "Georgia Institute of Technology", city: "Atlanta", state: "GA", date: "2026-12-03", amount: 1120000, years: 3,
    category: "Engineering", cfda: "47.041", program: "Major Research Instrumentation",
    abstract: "This project acquires a high-field cryogenic scanning tunneling microscope to support synthesis and study of two-dimensional heterostructures. The instrument will enable measurements of emergent electronic behavior at low temperature and high magnetic field, expanding shared research capacity for materials science and engineering. Training and broad access are central components of the instrumentation plan.",
    programOfficer: "Division of Chemical, Bioengineering, Environmental, and Transport Systems",
  },
];

const PROGRAMS = [
  "I-Corps", "IUSE", "Secure & Trustworthy Cyberspace", "SBIR Phase I", "Software & Hardware Foundation",
  "Robust Intelligence", "HCC-Human-Centered Computing", "Major Research Instrumentation",
];
const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
const displayDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });

export function PrecisionWorkbench() {
  const [query, setQuery] = useState("");
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [stateFilter, setStateFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [expanded, setExpanded] = useState({ dates: true, programs: true, amount: false, geography: false });
  const [activeGrant, setActiveGrant] = useState<Grant | null>(null);
  const [alertSaved, setAlertSaved] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState("");

  const filteredGrants = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return GRANTS.filter((grant) => {
      const searchable = [grant.id, grant.title, grant.pi, grant.institution, grant.city, grant.state, grant.category, grant.program].join(" ").toLowerCase();
      return (!needle || searchable.includes(needle))
        && (!selectedPrograms.length || selectedPrograms.includes(grant.program) || selectedPrograms.includes("Major Research Instrumentation") && grant.program === "Major Research Instrumentation")
        && (!stateFilter || grant.state === stateFilter)
        && (!fromDate || grant.date >= fromDate)
        && (!toDate || grant.date <= toDate)
        && (!minAmount || grant.amount >= Number(minAmount))
        && (!maxAmount || grant.amount <= Number(maxAmount));
    }).sort((a, b) => {
      const compare = sortBy === "amount" ? a.amount - b.amount : sortBy === "title" ? a.title.localeCompare(b.title) : sortBy === "institution" ? a.institution.localeCompare(b.institution) : a.date.localeCompare(b.date);
      return sortDirection === "desc" ? -compare : compare;
    });
  }, [query, selectedPrograms, stateFilter, fromDate, toDate, minAmount, maxAmount, sortBy, sortDirection]);

  const toggleProgram = (program: string) => setSelectedPrograms((current) => current.includes(program) ? current.filter((item) => item !== program) : [...current, program]);
  const clearFilters = () => { setQuery(""); setSelectedPrograms([]); setStateFilter(""); setFromDate(""); setToDate(""); setMinAmount(""); setMaxAmount(""); };
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2800); };
  const refresh = () => { setRefreshing(true); window.setTimeout(() => { setRefreshing(false); notify("Award index is up to date."); }, 850); };
  const exportCsv = () => {
    const rows = [["Award ID", "Title", "PI", "Institution", "City", "State", "Award Date", "Funding", "Years", "Program", "CFDA"], ...filteredGrants.map((g) => [g.id, g.title, g.pi, g.institution, g.city, g.state, g.date, String(g.amount), String(g.years), g.program, g.cfda])];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a"); link.href = url; link.download = "nsf-awards.csv"; link.click(); URL.revokeObjectURL(url);
    notify(`Exported ${filteredGrants.length} award${filteredGrants.length === 1 ? "" : "s"} to CSV.`);
  };

  const toggleSection = (key: keyof typeof expanded) => setExpanded((current) => ({ ...current, [key]: !current[key] }));
  const activeFilters = [
    ...selectedPrograms.map((item) => ({ label: item, remove: () => toggleProgram(item) })),
    ...(stateFilter ? [{ label: `State: ${stateFilter}`, remove: () => setStateFilter("") }] : []),
    ...(fromDate ? [{ label: `From ${fromDate}`, remove: () => setFromDate("") }] : []),
    ...(toDate ? [{ label: `To ${toDate}`, remove: () => setToDate("") }] : []),
    ...(minAmount ? [{ label: `Min ${money(Number(minAmount))}`, remove: () => setMinAmount("") }] : []),
    ...(maxAmount ? [{ label: `Max ${money(Number(maxAmount))}`, remove: () => setMaxAmount("") }] : []),
  ];

  return (
    <div className="precision-workbench min-h-screen">
      <header className="sticky top-0 z-30 border-b border-[#dce4e7] bg-[#f8fafa]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[70px] max-w-[1480px] items-center justify-between gap-4 px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#174d56] text-[#eff8f5]">
              <FlaskConical size={18} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <div className="wb-display truncate text-[15px] font-bold tracking-[-.035em] text-[#1b2b38]">NSF Grants Tracker</div>
              <div className="hidden text-[10px] font-semibold uppercase tracking-[.14em] text-[#82919b] sm:block">Research intelligence platform</div>
            </div>
            <span className="ml-2 hidden items-center gap-2 border-l border-[#dce4e7] pl-5 text-[12px] text-[#73838c] md:flex">
              <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7cb6a5] opacity-40" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#4b957f]" /></span>
              Index synced <span className="wb-mono text-[#4e626d]">30m ago</span>
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-5">
            <nav className="hidden items-center gap-5 text-[13px] text-[#657782] lg:flex">
              <a href="#signin" onClick={(event) => { event.preventDefault(); notify("Sign in is available to institutional members."); }} className="wb-button hover:text-[#174d56]">Sign In</a>
              <a href="#pricing" onClick={(event) => { event.preventDefault(); notify("Plans are tailored to your research office."); }} className="wb-button hover:text-[#174d56]">Pricing</a>
            </nav>
            <button onClick={refresh} className="wb-button wb-focus inline-flex h-9 items-center gap-2 rounded-md border border-[#d4dfe1] bg-white px-3 text-[12px] font-semibold text-[#38525e] hover:bg-[#f1f6f5]" aria-label="Refresh award data">
              <Activity size={14} className={refreshing ? "animate-pulse" : ""} /> <span className="hidden sm:inline">{refreshing ? "Syncing…" : "Sync status"}</span>
            </button>
            <button onClick={() => notify("Institutional access is ready for your workspace.")} className="wb-button wb-focus rounded-md bg-[#174d56] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#103f47] sm:px-4">Get access</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1480px] px-5 pb-14 pt-6 lg:px-8">
        <div className="wb-appear mb-5 flex flex-wrap items-center justify-between gap-4">
          <nav className="flex items-center gap-1 rounded-lg border border-[#dce4e7] bg-white p-1" aria-label="Main navigation">
            <button className="wb-button flex items-center gap-2 rounded-md bg-[#e8f0ef] px-3.5 py-2 text-[12px] font-semibold text-[#174d56]"><Activity size={14} />Dashboard</button>
            <button onClick={() => notify("Demo AI Agent: explore award signals with guided research prompts.")} className="wb-button flex items-center gap-2 rounded-md px-3.5 py-2 text-[12px] font-medium text-[#72828a] hover:bg-[#f4f7f7] hover:text-[#345461]"><Sparkles size={14} />Demo AI Agent</button>
            <button onClick={() => notify("Your saved AI Tracker alerts will appear here.")} className="wb-button flex items-center gap-2 rounded-md px-3.5 py-2 text-[12px] font-medium text-[#72828a] hover:bg-[#f4f7f7] hover:text-[#345461]"><Bell size={14} />My AI Tracker Agent</button>
          </nav>
          <div className="flex items-center gap-2 text-[11px] text-[#84929a]"><CircleHelp size={14} />Award records from NSF public data</div>
        </div>

        <section className="wb-appear-delay mb-6 overflow-hidden rounded-xl border border-[#d8e2e4] bg-white wb-panel-shadow">
          <div className="grid grid-cols-2 divide-x divide-y divide-[#e8edef] lg:grid-cols-[1.1fr_1.35fr_1fr_1fr] lg:divide-y-0">
            <Kpi label="Total grants" value="37,625" note="Across active and completed awards" symbol="01" />
            <Kpi label="Total funding" value="$20.15B" note="Cumulative obligation amount" symbol="02" />
            <Kpi label="Institutions" value="3,485" note="Awardee organizations" symbol="03" />
            <Kpi label="Awards · last 30 days" value="54" note="Newly indexed records" symbol="04" />
          </div>
        </section>

        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.17em] text-[#73858e]"><span className="h-px w-5 bg-[#75a5a2]" />Funding landscape</div>
            <h1 className="wb-display text-[25px] font-semibold tracking-[-.045em] text-[#1b2b38]">Award intelligence</h1>
          </div>
          <button onClick={() => { setAlertSaved((value) => !value); notify(alertSaved ? "Tracker alert removed." : "Tracker alert created from your current filters."); }} className={`wb-button wb-focus inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-[12px] font-semibold ${alertSaved ? "border-[#a9c9bc] bg-[#eaf4ef] text-[#28614f]" : "border-[#cfdcdd] bg-white text-[#315d62] hover:bg-[#f0f6f5]"}`}>
            {alertSaved ? <Check size={15} /> : <BookmarkPlus size={15} />}{alertSaved ? "Alert is tracking" : "Create AI alert"}
          </button>
        </div>

        <div className="grid items-start gap-5 xl:grid-cols-[268px_minmax(0,1fr)]">
          <aside className="wb-panel-shadow rounded-xl border border-[#dce4e7] bg-white">
            <div className="flex items-center justify-between border-b border-[#e7edef] px-4 py-3.5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#263b47]"><SlidersHorizontal size={15} className="text-[#47747a]" />Refine records</div>
              <button onClick={clearFilters} className="wb-button text-[11px] font-medium text-[#72838b] hover:text-[#174d56]">Clear all</button>
            </div>
            <div className="border-b border-[#e7edef] p-3.5">
              <label className="relative block">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91a0a7]" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search awards, PIs, institutions" className="wb-focus h-10 w-full rounded-md border border-[#dce4e7] bg-[#fbfcfc] pl-9 pr-3 text-[12px] text-[#2b414d] placeholder:text-[#98a5ab] focus:border-[#86aaa7] focus:outline-none" />
              </label>
              <p className="mt-2 px-0.5 text-[10px] text-[#93a0a6]">Search title, investigator, institution, or ID</p>
            </div>

            <FilterSection title="Award date range" open={expanded.dates} onToggle={() => toggleSection("dates")} count={fromDate || toDate ? 1 : 0}>
              <div className="grid grid-cols-2 gap-2">
                <DateField label="From" value={fromDate} onChange={setFromDate} />
                <DateField label="To" value={toDate} onChange={setToDate} />
              </div>
            </FilterSection>

            <FilterSection title="Fund programs" open={expanded.programs} onToggle={() => toggleSection("programs")} count={selectedPrograms.length}>
              <div className="max-h-[194px] space-y-0.5 overflow-auto pr-1 wb-scrollbar">
                {PROGRAMS.map((program) => (
                  <label key={program} className="flex cursor-pointer items-start gap-2.5 rounded px-1.5 py-1.5 text-[11px] leading-[1.35] text-[#566a75] hover:bg-[#f4f8f7]">
                    <input type="checkbox" checked={selectedPrograms.includes(program)} onChange={() => toggleProgram(program)} className="mt-[1px] h-3.5 w-3.5 shrink-0 accent-[#236b70]" />
                    {program}
                  </label>
                ))}
              </div>
            </FilterSection>

            <FilterSection title="Funding amount" open={expanded.amount} onToggle={() => toggleSection("amount")} count={minAmount || maxAmount ? 1 : 0}>
              <div className="grid grid-cols-2 gap-2">
                <MoneyField label="Minimum" value={minAmount} onChange={setMinAmount} />
                <MoneyField label="Maximum" value={maxAmount} onChange={setMaxAmount} />
              </div>
            </FilterSection>

            <FilterSection title="Awardee state" open={expanded.geography} onToggle={() => toggleSection("geography")} count={stateFilter ? 1 : 0}>
              <label className="block text-[10px] font-medium text-[#829199]">
                State / territory
                <select value={stateFilter} onChange={(event) => setStateFilter(event.target.value)} className="wb-focus mt-1.5 h-9 w-full rounded-md border border-[#dce4e7] bg-white px-2.5 text-[12px] text-[#40545f] focus:border-[#86aaa7] focus:outline-none">
                  <option value="">All locations</option>
                  {["GA", "IN", "MA", "NY", "OR"].map((state) => <option key={state} value={state}>{state}</option>)}
                </select>
              </label>
            </FilterSection>
            <div className="px-4 pb-4 pt-2">
              <button onClick={() => { setAlertSaved(true); notify("Alert created from your current filter set."); }} className="wb-button flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-[#b8cdcd] bg-[#f7faf9] py-2.5 text-[11px] font-semibold text-[#35696b] hover:bg-[#eef5f3]"><Sparkles size={13} />Track this filter with AI</button>
            </div>
          </aside>

          <section className="min-w-0 overflow-hidden rounded-xl border border-[#dce4e7] bg-white wb-panel-shadow">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e6ecee] px-4 py-4 sm:px-5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="wb-display text-[16px] font-semibold tracking-[-.025em] text-[#233844]">Recently awarded</h2>
                  <span className="rounded-full border border-[#dce7e6] bg-[#f1f6f5] px-2 py-0.5 wb-mono text-[10px] text-[#527679]">{filteredGrants.length}</span>
                </div>
                <p className="mt-1 text-[11px] text-[#829198]">A live slice of the NSF award database</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex h-9 items-center gap-2 rounded-md border border-[#dce4e7] bg-white pl-2.5 pr-2 text-[10px] font-medium text-[#84929a]">
                  <ArrowDownUp size={13} />
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="wb-focus max-w-[125px] bg-transparent text-[11px] text-[#435964] outline-none">
                    <option value="date">Award date</option><option value="amount">Funding amount</option><option value="title">Title</option><option value="institution">Institution</option>
                  </select>
                </label>
                <button aria-label={`Sort ${sortDirection === "desc" ? "ascending" : "descending"}`} onClick={() => setSortDirection((direction) => direction === "desc" ? "asc" : "desc")} className="wb-button wb-focus flex h-9 w-9 items-center justify-center rounded-md border border-[#dce4e7] text-[#637780] hover:bg-[#f4f7f7]"><ArrowDownUp size={14} className={sortDirection === "asc" ? "rotate-180" : ""} /></button>
                <button onClick={exportCsv} className="wb-button wb-focus flex h-9 items-center gap-2 rounded-md border border-[#d1dcdf] px-3 text-[11px] font-semibold text-[#425c67] hover:bg-[#f4f7f7]"><Download size={14} />Export CSV</button>
              </div>
            </div>

            {activeFilters.length > 0 && <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e9eeef] bg-[#fbfcfc] px-4 py-2.5 sm:px-5">
              <span className="mr-1 text-[10px] font-semibold uppercase tracking-[.1em] text-[#9aa6aa]">Active filters</span>
              {activeFilters.map((filter) => <button key={filter.label} onClick={filter.remove} className="wb-button inline-flex items-center gap-1 rounded-full border border-[#d8e5e3] bg-[#edf4f2] px-2.5 py-1 text-[10px] font-medium text-[#476c6c] hover:bg-[#e1eeeb]">{filter.label}<X size={10} /></button>)}
              <button onClick={clearFilters} className="ml-1 text-[10px] font-medium text-[#76878e] underline decoration-[#bbc6c9] underline-offset-2 hover:text-[#174d56]">Reset</button>
            </div>}

            <div className="flex items-center justify-between border-b border-[#e9eeef] bg-[#f8fafa] px-4 py-2.5 sm:px-5">
              <div className="text-[11px] text-[#72828a]">Showing <span className="wb-mono font-medium text-[#3e5661]">{filteredGrants.length}</span> of <span className="wb-mono">37,625</span> records</div>
              <div className="hidden items-center gap-2 text-[10px] text-[#8a989e] sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-[#69a18c]" />Synced 30 minutes ago</div>
            </div>

            <div>
              {filteredGrants.length === 0 ? (
                <div className="flex min-h-[310px] flex-col items-center justify-center px-6 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#edf3f2] text-[#5a8180]"><Filter size={18} /></div>
                  <h3 className="wb-display text-[14px] font-semibold text-[#304650]">No awards match this view</h3>
                  <p className="mt-1 max-w-[300px] text-[12px] leading-5 text-[#819097]">Try a broader date range or remove one of your filters to see more records.</p>
                  <button onClick={clearFilters} className="wb-button mt-4 rounded-md border border-[#d6e0e1] px-3 py-2 text-[11px] font-semibold text-[#3f686b] hover:bg-[#f1f6f5]">Clear all filters</button>
                </div>
              ) : filteredGrants.map((grant, index) => (
                <article key={grant.id} onClick={() => setActiveGrant(grant)} className={`wb-button group grid cursor-pointer gap-3 border-b border-[#e9eeef] px-4 py-4 hover:bg-[#f8fbfa] sm:px-5 sm:py-[17px] md:grid-cols-[minmax(0,1fr)_145px] ${index === 0 ? "wb-appear" : ""}`}>
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="wb-mono text-[10px] font-medium tracking-[.02em] text-[#758890]">NSF-{grant.id}</span>
                      {grant.isNew && <span className="rounded-sm border border-[#cbe0d7] bg-[#edf6f1] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[.09em] text-[#477965]">New</span>}
                    </div>
                    <h3 className="wb-display max-w-[820px] text-[13px] font-semibold leading-[1.5] tracking-[-.012em] text-[#263b46] group-hover:text-[#155d63] sm:text-[14px]">{grant.title}</h3>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#6e8089]">
                      <span className="font-medium text-[#526872]">{grant.pi}</span>
                      <span>{grant.institution}</span>
                      <span className="inline-flex items-center gap-1"><MapPin size={11} />{grant.city}, {grant.state}</span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <span className="rounded-sm border border-[#dbe5e5] bg-[#f6f9f8] px-2 py-1 text-[10px] text-[#587078]">{grant.category}</span>
                      <span className="text-[10px] text-[#87959b]">{grant.program}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#eff2f2] pt-3 md:flex-col md:items-end md:justify-center md:border-0 md:pt-0">
                    <div className="md:text-right">
                      <div className="wb-mono text-[14px] font-medium tracking-[-.04em] text-[#243a45]">{money(grant.amount)}</div>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#839198] md:justify-end"><Clock3 size={11} />{grant.years} {grant.years === 1 ? "year" : "years"} <span className="text-[#c0c9cb]">·</span> {displayDate(grant.date)}</div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#47777a] md:mt-2">View award <ArrowRight size={12} /></span>
                  </div>
                </article>
              ))}
            </div>
            {filteredGrants.length > 0 && <footer className="flex flex-wrap items-center justify-between gap-3 bg-[#fbfcfc] px-4 py-3.5 sm:px-5">
              <span className="text-[10px] text-[#8b989e]">Previewing sample records from the public awards index</span>
              <div className="flex items-center gap-1">
                <button disabled className="wb-button flex h-7 w-7 items-center justify-center rounded border border-[#e0e7e8] text-[#aab5b8] disabled:cursor-not-allowed" aria-label="Previous page"><ChevronLeft size={14} /></button>
                <span className="wb-mono px-2 text-[10px] text-[#5f737c]">1 / 753</span>
                <button onClick={() => notify("Connect to the full index to browse additional records.")} className="wb-button wb-focus flex h-7 w-7 items-center justify-center rounded border border-[#dce4e7] text-[#72838a] hover:bg-[#f1f6f5]" aria-label="Next page"><ChevronRight size={14} /></button>
              </div>
            </footer>}
          </section>
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#dce4e7] pt-4 text-[10px] text-[#8a989e]">
          <span>NSF award data · Public records, organized for research discovery</span>
          <span className="wb-mono tracking-wide">DATASET / NSF-AWD-2026.12</span>
        </footer>
      </main>

      {activeGrant && <div className="fixed inset-0 z-50">
        <button aria-label="Close award inspector" onClick={() => setActiveGrant(null)} className="absolute inset-0 cursor-default bg-[#142731]/30 backdrop-blur-[1px]" />
        <aside className="wb-appear absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col border-l border-[#dbe3e5] bg-[#fbfcfc] shadow-[-18px_0_50px_rgba(21,42,52,.16)]" role="dialog" aria-modal="true" aria-label={`Award details ${activeGrant.id}`}>
          <div className="flex items-center justify-between border-b border-[#e2e9ea] px-5 py-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.13em] text-[#647881]"><span className="h-1.5 w-1.5 rounded-full bg-[#619a84]" />Award detail inspector</div>
            <button onClick={() => setActiveGrant(null)} aria-label="Close inspector" className="wb-button wb-focus flex h-8 w-8 items-center justify-center rounded-md border border-[#e0e7e8] text-[#6e8088] hover:bg-white"><X size={15} /></button>
          </div>
          <div className="wb-scrollbar flex-1 overflow-y-auto px-5 pb-8 pt-5 sm:px-7">
            <div className="mb-3 flex items-center gap-2">
              <span className="wb-mono text-[11px] text-[#71858d]">NSF-{activeGrant.id}</span>
              {activeGrant.isNew && <span className="rounded-sm border border-[#cbe0d7] bg-[#edf6f1] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[.09em] text-[#477965]">New award</span>}
            </div>
            <h2 className="wb-display text-[22px] font-semibold leading-[1.32] tracking-[-.04em] text-[#1e3541]">{activeGrant.title}</h2>
            <div className="mt-4 flex items-baseline justify-between border-y border-[#e4ebec] py-4">
              <div><div className="mb-1 text-[9px] font-bold uppercase tracking-[.14em] text-[#8a999f]">Award amount</div><div className="wb-mono text-[23px] tracking-[-.05em] text-[#174d56]">{money(activeGrant.amount)}</div></div>
              <div className="text-right"><div className="mb-1 text-[9px] font-bold uppercase tracking-[.14em] text-[#8a999f]">Award date</div><div className="wb-mono text-[12px] text-[#516771]">{displayDate(activeGrant.date)}</div></div>
            </div>
            <div className="my-5">
              <div className="mb-2.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.13em] text-[#74858d]"><span className="h-px w-4 bg-[#8aa8a6]" />Project abstract</div>
              <p className="text-[13px] leading-[1.8] text-[#526771]">{activeGrant.abstract}</p>
            </div>
            <div className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#e1e8e9] bg-[#e1e8e9]">
              <DetailValue label="Principal investigator" value={activeGrant.pi} />
              <DetailValue label="Awardee institution" value={activeGrant.institution} />
              <DetailValue label="Location" value={`${activeGrant.city}, ${activeGrant.state}`} />
              <DetailValue label="Duration" value={`${activeGrant.years} ${activeGrant.years === 1 ? "year" : "years"}`} />
              <DetailValue label="CFDA" value={activeGrant.cfda} mono />
              <DetailValue label="Award ID" value={activeGrant.id} mono />
            </div>
            <div className="mb-5 rounded-lg border border-[#e1e8e9] bg-white p-4">
              <div className="mb-2 text-[9px] font-bold uppercase tracking-[.14em] text-[#89979d]">Program & administration</div>
              <div className="text-[12px] font-semibold text-[#405762]">{activeGrant.program}</div>
              <div className="mt-1.5 text-[11px] leading-5 text-[#7b8b91]">Program officer · {activeGrant.programOfficer}</div>
              <div className="mt-2 inline-flex rounded-sm border border-[#dbe5e5] bg-[#f6f9f8] px-2 py-1 text-[10px] text-[#617981]">{activeGrant.category}</div>
            </div>
            <button onClick={() => { setAlertSaved(true); notify(`Tracking updates related to award ${activeGrant.id}.`); }} className="wb-button flex w-full items-center justify-center gap-2 rounded-md bg-[#174d56] py-3 text-[12px] font-semibold text-white hover:bg-[#103f47]"><Bell size={14} />Track related award activity</button>
            <p className="mt-3 text-center text-[10px] text-[#96a1a6]">Award detail preview · NSF public data</p>
          </div>
          <div className="border-t border-[#e2e9ea] bg-white px-5 py-3.5">
            <button onClick={() => { setActiveGrant(null); notify(`Award ${activeGrant.id} selected for review.`); }} className="wb-button flex w-full items-center justify-between text-[11px] font-semibold text-[#557179] hover:text-[#174d56]">Return to award results <ExternalLink size={13} /></button>
          </div>
        </aside>
      </div>}

      {toast && <div role="status" className="wb-appear fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-lg border border-[#345d60] bg-[#1d4148] px-4 py-3 text-[12px] font-medium text-[#eff7f4] shadow-lg"><Check size={14} className="text-[#a8d4bd]" />{toast}</div>}
    </div>
  );
}

function Kpi({ label, value, note, symbol }: { label: string; value: string; note: string; symbol: string }) {
  return <div className="relative px-4 py-4 sm:px-5 sm:py-[18px]">
    <span className="wb-mono absolute right-4 top-4 text-[9px] text-[#b3c0c3]">{symbol}</span>
    <div className="text-[10px] font-semibold uppercase tracking-[.1em] text-[#788991]">{label}</div>
    <div className="wb-display mt-1.5 text-[24px] font-semibold tracking-[-.055em] text-[#203642] sm:text-[27px]">{value}</div>
    <div className="mt-1 text-[10px] text-[#96a2a6]">{note}</div>
  </div>;
}

function FilterSection({ title, open, onToggle, count, children }: { title: string; open: boolean; onToggle: () => void; count: number; children: ReactNode }) {
  return <section className="border-b border-[#e8edef]">
    <button onClick={onToggle} aria-expanded={open} className="wb-button flex w-full items-center justify-between px-4 py-3 text-left">
      <span className="flex items-center gap-2 text-[11px] font-semibold text-[#405560]">{title}{count > 0 && <span className="wb-mono flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#e7f0ee] px-1 text-[9px] text-[#3d706c]">{count}</span>}</span>
      <ChevronDown size={14} className={`text-[#91a0a5] transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
    {open && <div className="px-4 pb-4">{children}</div>}
  </section>;
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-[10px] font-medium text-[#829199]">{label}<input type="date" value={value} onChange={(event) => onChange(event.target.value)} className="wb-focus mt-1.5 h-9 w-full min-w-0 rounded-md border border-[#dce4e7] bg-white px-2 text-[10px] text-[#50646e] focus:border-[#86aaa7] focus:outline-none" /></label>;
}

function MoneyField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-[10px] font-medium text-[#829199]">{label}<div className="mt-1.5 flex h-9 items-center rounded-md border border-[#dce4e7] bg-white px-2 focus-within:border-[#86aaa7]"><span className="wb-mono text-[10px] text-[#98a4a9]">$</span><input inputMode="numeric" type="number" min="0" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Any" className="wb-mono wb-focus w-full min-w-0 border-0 bg-transparent pl-1 text-[10px] text-[#50646e] outline-none placeholder:text-[#a6b0b4]" /></div></label>;
}

function DetailValue({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div className="min-w-0 bg-white p-3.5">
    <div className="mb-1.5 text-[9px] font-semibold uppercase tracking-[.1em] text-[#8a989d]">{label}</div>
    <div className={`break-words text-[11px] font-medium leading-[1.5] text-[#405660] ${mono ? "wb-mono" : ""}`}>{value}</div>
  </div>;
}
