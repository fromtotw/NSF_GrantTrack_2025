import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { BookmarkPlus } from 'lucide-react';
import Header from '@/components/Header';
import Navigation from '@/components/Navigation';
import FilterSidebar from '@/components/FilterSidebar';
import MainContent from '@/components/MainContent';
import StatsCards from '@/components/StatsCards';
import { grantsApi } from '@/lib/api';
import { FilterState } from '@/types/filters';
import { GrantStats } from '@shared/schema';

export default function Dashboard() {
  const [filters, setFilters] = useState<FilterState>({
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    fundPrograms: [],
    minAmount: undefined,
    maxAmount: undefined,
    selectedState: '',
    amountRange: '',
    sortBy: 'date',
    page: 1,
    pageSize: 50,
  });

  const [appliedFilters, setAppliedFilters] = useState<FilterState>(filters);

  const {
    data: grantsData,
    isLoading: grantsLoading,
    error: grantsError,
  } = useQuery({
    queryKey: ['/api/grants', appliedFilters],
    queryFn: () => grantsApi.getGrants(appliedFilters),
  });

  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/stats'],
    queryFn: grantsApi.getStats,
  });

  const defaultStats: GrantStats = {
    totalGrants: 0,
    totalFunding: 0,
    uniqueInstitutions: 0,
    newGrants: 0,
    lastUpdated: new Date().toISOString(),
  };

  const handleFiltersChange = (newFilters: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleAppliedFiltersChange = (newFilters: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setAppliedFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleApplyFilters = () => {
    setAppliedFilters({ ...filters, page: 1 });
  };

  const handleClearFilters = () => {
    const clearedFilters: FilterState = {
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      fundPrograms: [],
      minAmount: undefined,
      maxAmount: undefined,
      selectedState: '',
      amountRange: '',
      sortBy: 'date',
      page: 1,
      pageSize: 50,
    };
    setFilters(clearedFilters);
    setAppliedFilters(clearedFilters);
  };

  useEffect(() => {
    if (
      appliedFilters.sortBy !== filters.sortBy ||
      appliedFilters.pageSize !== filters.pageSize
    ) {
      setAppliedFilters((prev) => ({
        ...prev,
        sortBy: filters.sortBy,
        pageSize: filters.pageSize,
        page: 1,
      }));
    }
  }, [filters.sortBy, filters.pageSize, appliedFilters.sortBy, appliedFilters.pageSize]);

  if (grantsError) {
    return (
      <div className="min-h-screen bg-[#f4f7f7] text-[#1b2b38]">
        <Header lastUpdated={statsData?.lastUpdated} />
        <main className="mx-auto max-w-[1480px] px-5 py-8 lg:px-8">
          <div className="rounded-xl border border-red-200 bg-red-50/80 p-6">
            <h2 className="wb-display text-base font-semibold text-red-900 mb-1.5">
              Unable to load NSF award records
            </h2>
            <p className="text-sm text-red-700">
              {grantsError.message || 'Failed to load grants data. Please try refreshing the page.'}
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7f7] text-[#1b2b38]">
      <Header lastUpdated={statsData?.lastUpdated} />

      <main className="mx-auto max-w-[1480px] px-5 pb-14 pt-6 lg:px-8">
        <Navigation />

        {/* Stats KPI Band */}
        <div className="mb-6">
          {statsLoading ? (
            <div className="overflow-hidden rounded-xl border border-[#d8e2e4] bg-white wb-panel-shadow">
              <div className="grid grid-cols-2 divide-x divide-y divide-[#e8edef] lg:grid-cols-4 lg:divide-y-0">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="animate-pulse px-5 py-5">
                    <div className="h-3 w-20 rounded bg-[#e8edef] mb-3" />
                    <div className="h-7 w-28 rounded bg-[#dfe7e9]" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <StatsCards stats={statsData || defaultStats} />
          )}
        </div>

        {/* Section Header */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[#73858e]">
              <span className="h-px w-5 bg-[#75a5a2]" />
              Funding landscape
            </div>
            <h1 className="wb-display text-[25px] font-semibold tracking-[-0.045em] text-[#1b2b38]">
              Award intelligence
            </h1>
          </div>

          <Link
            href="/grant-alerts"
            className="wb-button wb-focus inline-flex items-center gap-2 rounded-md border border-[#cfdcdd] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#315d62] hover:bg-[#f0f6f5]"
          >
            <BookmarkPlus size={15} />
            Create AI alert
          </Link>
        </div>

        {/* Main 2-column Workbench Grid */}
        <div className="grid items-start gap-5 xl:grid-cols-[276px_minmax(0,1fr)]">
          <FilterSidebar
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onApplyFilters={handleApplyFilters}
            onClearFilters={handleClearFilters}
          />

          <MainContent
            grants={grantsData?.grants || []}
            total={grantsData?.total || 0}
            filters={appliedFilters}
            onFiltersChange={handleAppliedFiltersChange}
            onClearFilters={handleClearFilters}
            lastUpdated={statsData?.lastUpdated}
            isLoading={grantsLoading}
          />
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#dce4e7] pt-4 text-[10px] text-[#8a989e]">
          <span>NSF award data · Public records, organized for research discovery</span>
          <span className="wb-mono tracking-wide">
            INDEX / {statsData?.totalGrants?.toLocaleString() || 'LIVE'} AWARDS
          </span>
        </footer>
      </main>
    </div>
  );
}
