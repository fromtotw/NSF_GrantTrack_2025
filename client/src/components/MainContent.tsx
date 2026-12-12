import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import {
  ArrowDownUp,
  Bell,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Filter,
  X,
} from 'lucide-react';
import { NSFGrant } from '@shared/schema';
import GrantCard from './GrantCard';
import { FilterState } from '@/types/filters';
import { grantsApi } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

interface MainContentProps {
  grants: NSFGrant[];
  total: number;
  filters: FilterState;
  onFiltersChange: (filters: Partial<FilterState>) => void;
  onClearFilters?: () => void;
  lastUpdated?: string;
  isLoading?: boolean;
}

export default function MainContent({
  grants,
  total,
  filters,
  onFiltersChange,
  onClearFilters,
  lastUpdated,
  isLoading,
}: MainContentProps) {
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const [activeGrant, setActiveGrant] = useState<NSFGrant | null>(null);

  useEffect(() => {
    if (!activeGrant) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveGrant(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeGrant]);

  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
  const startRecord = total > 0 ? (filters.page - 1) * filters.pageSize + 1 : 0;
  const endRecord = Math.min(filters.page * filters.pageSize, total);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const blob = await grantsApi.exportGrants(filters);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nsf_grants.csv';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: 'Export successful',
        description: 'Grant data has been exported to CSV.',
      });
    } catch {
      toast({
        title: 'Export failed',
        description: 'Failed to export grant data.',
        variant: 'destructive',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    onFiltersChange({ page: newPage });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getPageNumbers = () => {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, filters.page - Math.floor(maxVisible / 2));
    const end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  const isNewGrant = (grant: NSFGrant) => {
    if (!grant.date) return false;
    const grantDate = new Date(grant.date);
    if (Number.isNaN(grantDate.getTime())) return false;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return grantDate >= thirtyDaysAgo;
  };

  const formatMoney = (amount?: string | number) => {
    const num =
      typeof amount === 'number'
        ? amount
        : parseInt((amount || '0').replace(/[^\d]/g, ''), 10) || 0;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unavailable';
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
  };

  const formatSyncLabel = (iso?: string) => {
    if (!iso) return 'Live index';
    const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    if (diffMin < 1) return 'Synced just now';
    if (diffMin < 60) return `Synced ${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Synced ${diffHours}h ago`;
    return `Synced ${Math.floor(diffHours / 24)}d ago`;
  };

  const activeFilterChips: { label: string; remove: () => void }[] = [
    ...(filters.searchQuery
      ? [{ label: `Query: "${filters.searchQuery}"`, remove: () => onFiltersChange({ searchQuery: '', page: 1 }) }]
      : []),
    ...(filters.fundPrograms || []).map((program) => ({
      label: program,
      remove: () =>
        onFiltersChange({
          fundPrograms: (filters.fundPrograms || []).filter((p) => p !== program),
          page: 1,
        }),
    })),
    ...(filters.selectedState
      ? [{ label: `State: ${filters.selectedState}`, remove: () => onFiltersChange({ selectedState: '', page: 1 }) }]
      : []),
    ...(filters.dateFrom
      ? [{ label: `From ${filters.dateFrom}`, remove: () => onFiltersChange({ dateFrom: '', page: 1 }) }]
      : []),
    ...(filters.dateTo
      ? [{ label: `To ${filters.dateTo}`, remove: () => onFiltersChange({ dateTo: '', page: 1 }) }]
      : []),
    ...(filters.minAmount !== undefined
      ? [
          {
            label: `Min ${formatMoney(filters.minAmount)}`,
            remove: () => onFiltersChange({ minAmount: undefined, amountRange: '', page: 1 }),
          },
        ]
      : []),
    ...(filters.maxAmount !== undefined
      ? [
          {
            label: `Max ${formatMoney(filters.maxAmount)}`,
            remove: () => onFiltersChange({ maxAmount: undefined, amountRange: '', page: 1 }),
          },
        ]
      : []),
  ];

  const getActiveGrantYears = (grant: NSFGrant) => {
    if (!grant.startDate || !grant.expDate) return 'Not specified';
    const start = new Date(grant.startDate).getTime();
    const end = new Date(grant.expDate).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 'Not specified';
    const y = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24 * 365)));
    return `${y} ${y === 1 ? 'year' : 'years'}`;
  };

  return (
    <>
      <section className="wb-panel-shadow min-w-0 overflow-hidden rounded-xl border border-[#dce4e7] bg-white">
        {/* Panel Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e6ecee] px-4 py-4 sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="wb-display text-[16px] font-semibold tracking-[-0.025em] text-[#233844]">
                Recently awarded
              </h2>
              <span className="wb-mono rounded-full border border-[#dce7e6] bg-[#f1f6f5] px-2 py-0.5 text-[10px] text-[#527679]">
                {total.toLocaleString()}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#829198]">
              Live records from the NSF federal award database
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-9 items-center gap-2 rounded-md border border-[#dce4e7] bg-white pl-2.5 pr-2 text-[10px] font-medium text-[#84929a]">
              <ArrowDownUp size={13} />
              <select
                value={filters.sortBy}
                onChange={(e) =>
                  onFiltersChange({
                    sortBy: e.target.value as 'date' | 'amount' | 'title' | 'institution',
                    page: 1,
                  })
                }
                aria-label="Sort awards by"
                className="wb-focus bg-transparent text-[11px] font-medium text-[#435964] outline-none"
              >
                <option value="date">Award date</option>
                <option value="amount">Funding amount</option>
                <option value="title">Title</option>
                <option value="institution">Institution</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="wb-button wb-focus flex h-9 items-center gap-2 rounded-md border border-[#d1dcdf] bg-white px-3 text-[11px] font-semibold text-[#425c67] hover:bg-[#f4f7f7] disabled:opacity-60"
            >
              <Download size={14} />
              <span>{isExporting ? 'Exporting…' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e9eeef] bg-[#fbfcfc] px-4 py-2.5 sm:px-5">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#9aa6aa]">
              Active filters
            </span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.remove}
                className="wb-button inline-flex items-center gap-1 rounded-full border border-[#d8e5e3] bg-[#edf4f2] px-2.5 py-1 text-[10px] font-medium text-[#476c6c] hover:bg-[#e1eeeb]"
              >
                {chip.label}
                <X size={10} />
              </button>
            ))}
            {onClearFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="ml-1 text-[10px] font-medium text-[#76878e] underline decoration-[#bbc6c9] underline-offset-2 hover:text-[#174d56]"
              >
                Reset
              </button>
            )}
          </div>
        )}

        {/* Sub-bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e9eeef] bg-[#f8fafa] px-4 py-2.5 sm:px-5">
          <div className="text-[11px] text-[#72828a]">
            Showing{' '}
            <span className="wb-mono font-medium text-[#3e5661]">
              {startRecord.toLocaleString()}–{endRecord.toLocaleString()}
            </span>{' '}
            of <span className="wb-mono">{total.toLocaleString()}</span> records
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 text-[10px] text-[#8a989e] sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#69a18c]" />
              {formatSyncLabel(lastUpdated)}
            </div>
            <label className="flex items-center gap-1.5 text-[10px] text-[#788890]">
              <span>Per page</span>
              <select
                value={filters.pageSize}
                onChange={(e) =>
                  onFiltersChange({ pageSize: Number(e.target.value), page: 1 })
                }
                className="wb-mono rounded border border-[#dce4e7] bg-white px-1.5 py-0.5 text-[10px] text-[#3e5661] outline-none"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
          </div>
        </div>

        {/* Records List */}
        <div>
          {isLoading ? (
            <div className="divide-y divide-[#e9eeef]">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="animate-pulse px-5 py-5">
                  <div className="mb-2.5 h-3 w-24 rounded bg-[#e8edef]" />
                  <div className="mb-2.5 h-4 w-3/4 rounded bg-[#e2e9eb]" />
                  <div className="h-3 w-1/2 rounded bg-[#edf2f3]" />
                </div>
              ))}
            </div>
          ) : grants.length === 0 ? (
            <div className="flex min-h-[310px] flex-col items-center justify-center px-6 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#edf3f2] text-[#5a8180]">
                <Filter size={18} />
              </div>
              <h3 className="wb-display text-[14px] font-semibold text-[#304650]">
                No awards match this view
              </h3>
              <p className="mt-1 max-w-[320px] text-[12px] leading-5 text-[#819097]">
                Try broadening your date range, adjusting funding bounds, or removing one of your active filters.
              </p>
              {onClearFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="wb-button mt-4 rounded-md border border-[#d6e0e1] bg-white px-3.5 py-2 text-[11px] font-semibold text-[#3f686b] hover:bg-[#f1f6f5]"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            grants.map((grant, index) => (
              <GrantCard
                key={`${grant.id}-${index}`}
                grant={grant}
                isNew={isNewGrant(grant)}
                onSelect={setActiveGrant}
              />
            ))
          )}
        </div>

        {/* Footer Pagination */}
        {!isLoading && totalPages > 1 && grants.length > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 bg-[#fbfcfc] px-4 py-3.5 sm:px-5">
            <span className="wb-mono text-[10px] text-[#7c8c93]">
              Page {filters.page} of {totalPages.toLocaleString()}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handlePageChange(filters.page - 1)}
                disabled={filters.page <= 1}
                aria-label="Previous page"
                data-testid="button-previous-bottom"
                className="wb-button wb-focus flex h-8 w-8 items-center justify-center rounded border border-[#dce4e7] bg-white text-[#5d717a] hover:bg-[#f1f6f5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={14} />
              </button>

              {getPageNumbers().map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => handlePageChange(pageNum)}
                  data-testid={`button-page-${pageNum}-bottom`}
                  className={`wb-button wb-mono wb-focus flex h-8 min-w-[32px] items-center justify-center rounded border px-2 text-[11px] ${
                    pageNum === filters.page
                      ? 'border-[#174d56] bg-[#174d56] font-medium text-white'
                      : 'border-[#dce4e7] bg-white text-[#556a73] hover:bg-[#f1f6f5]'
                  }`}
                >
                  {pageNum}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handlePageChange(filters.page + 1)}
                disabled={filters.page >= totalPages}
                aria-label="Next page"
                data-testid="button-next-bottom"
                className="wb-button wb-focus flex h-8 w-8 items-center justify-center rounded border border-[#dce4e7] bg-white text-[#5d717a] hover:bg-[#f1f6f5] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </footer>
        )}
      </section>

      {/* Slide-Over Award Detail Inspector */}
      {activeGrant && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close award inspector"
            onClick={() => setActiveGrant(null)}
            className="absolute inset-0 cursor-default bg-[#142731]/30 backdrop-blur-[1px]"
          />
          <aside
            className="wb-appear absolute inset-y-0 right-0 flex w-full max-w-[540px] flex-col border-l border-[#dbe3e5] bg-[#fbfcfc] shadow-[-18px_0_50px_rgba(21,42,52,0.16)]"
            role="dialog"
            aria-modal="true"
            aria-label={`Award details ${activeGrant.id}`}
          >
            <div className="flex items-center justify-between border-b border-[#e2e9ea] px-5 py-4">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.13em] text-[#647881]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#619a84]" />
                Award detail inspector
              </div>
              <button
                type="button"
                onClick={() => setActiveGrant(null)}
                aria-label="Close inspector"
                className="wb-button wb-focus flex h-8 w-8 items-center justify-center rounded-md border border-[#e0e7e8] text-[#6e8088] hover:bg-white"
              >
                <X size={15} />
              </button>
            </div>

            <div className="wb-scrollbar flex-1 overflow-y-auto px-5 pb-8 pt-5 sm:px-7">
              <div className="mb-3 flex items-center gap-2">
                <span className="wb-mono text-[11px] text-[#71858d]">
                  NSF-{activeGrant.id}
                </span>
                {isNewGrant(activeGrant) && (
                  <span className="rounded-sm border border-[#cbe0d7] bg-[#edf6f1] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.09em] text-[#477965]">
                    New award
                  </span>
                )}
              </div>

              <h2 className="wb-display text-[20px] font-semibold leading-[1.35] tracking-[-0.03em] text-[#1e3541]">
                {activeGrant.title}
              </h2>

              <div className="mt-4 flex items-baseline justify-between border-y border-[#e4ebec] py-4">
                <div>
                  <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a999f]">
                    Obligated funding
                  </div>
                  <div className="wb-mono text-[22px] tracking-[-0.04em] text-[#174d56]">
                    {formatMoney(activeGrant.fundsObligatedAmt)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8a999f]">
                    Award date
                  </div>
                  <div className="wb-mono text-[12px] text-[#516771]">
                    {formatDate(activeGrant.date)}
                  </div>
                </div>
              </div>

              {activeGrant.abstractText && (
                <div className="my-5">
                  <div className="mb-2.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-[#74858d]">
                    <span className="h-px w-4 bg-[#8aa8a6]" />
                    Project abstract
                  </div>
                  <p className="text-[13px] leading-[1.8] text-[#4c616b]">
                    {activeGrant.abstractText}
                  </p>
                </div>
              )}

              <div className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#e1e8e9] bg-[#e1e8e9]">
                <DetailValue
                  label="Principal investigator"
                  value={
                    [activeGrant.piFirstName, activeGrant.piLastName]
                      .filter(Boolean)
                      .join(' ') || 'Not listed'
                  }
                />
                <DetailValue
                  label="Awardee institution"
                  value={activeGrant.awardeeName || 'Not listed'}
                />
                <DetailValue
                  label="Location"
                  value={
                    [activeGrant.awardeeCity, activeGrant.awardeeStateCode]
                      .filter(Boolean)
                      .join(', ') || 'Not listed'
                  }
                />
                <DetailValue label="Duration" value={getActiveGrantYears(activeGrant)} />
                <DetailValue
                  label="CFDA"
                  value={activeGrant.cfdaNumber || 'Not listed'}
                  mono
                />
                <DetailValue label="Award ID" value={activeGrant.id} mono />
              </div>

              <div className="mb-5 rounded-lg border border-[#e1e8e9] bg-white p-4">
                <div className="mb-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[#89979d]">
                  Program & administration
                </div>
                <div className="text-[12px] font-semibold text-[#405762]">
                  {activeGrant.fundProgramName || 'NSF Research Program'}
                </div>
                {activeGrant.poName && (
                  <div className="mt-1.5 text-[11px] leading-5 text-[#7b8b91]">
                    Program officer · {activeGrant.poName}
                    {activeGrant.poEmail ? ` (${activeGrant.poEmail})` : ''}
                  </div>
                )}
                {activeGrant.category && (
                  <div className="mt-2 inline-flex rounded-sm border border-[#dbe5e5] bg-[#f6f9f8] px-2 py-1 text-[10px] text-[#617981]">
                    {activeGrant.category}
                  </div>
                )}
              </div>

              <Link
                href="/grant-alerts"
                className="wb-button flex w-full items-center justify-center gap-2 rounded-md bg-[#174d56] py-3 text-[12px] font-semibold text-white hover:bg-[#103f47]"
              >
                <Bell size={14} />
                Track related award activity
              </Link>
            </div>

            <div className="border-t border-[#e2e9ea] bg-white px-5 py-3.5">
              <a
                href={`https://www.nsf.gov/awardsearch/showAward?AWD_ID=${activeGrant.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="wb-button flex w-full items-center justify-between text-[11px] font-semibold text-[#476d74] hover:text-[#174d56]"
              >
                <span>Open official record on NSF.gov</span>
                <ExternalLink size={13} />
              </a>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function DetailValue({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0 bg-white p-3.5">
      <div className="mb-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#8a989d]">
        {label}
      </div>
      <div
        className={`break-words text-[11px] font-medium leading-[1.5] text-[#405660] ${
          mono ? 'wb-mono' : ''
        }`}
      >
        {value}
      </div>
    </div>
  );
}
