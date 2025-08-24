import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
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
    pageSize: 50
  });

  const [appliedFilters, setAppliedFilters] = useState<FilterState>(filters);

  // Fetch grants data
  const { 
    data: grantsData, 
    isLoading: grantsLoading, 
    error: grantsError 
  } = useQuery({
    queryKey: ['/api/grants', appliedFilters],
    queryFn: () => grantsApi.getGrants(appliedFilters),
  });

  // Fetch stats data
  const { 
    data: statsData, 
    isLoading: statsLoading 
  } = useQuery({
    queryKey: ['/api/stats'],
    queryFn: grantsApi.getStats,
  });

  const defaultStats: GrantStats = {
    totalGrants: 0,
    totalFunding: 0,
    uniqueInstitutions: 0,
    newGrants: 0,
    lastUpdated: new Date().toISOString()
  };

  const handleFiltersChange = (newFilters: Partial<FilterState>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const handleAppliedFiltersChange = (newFilters: Partial<FilterState>) => {
    // For immediate changes like page, pageSize, and sortBy, update both states
    if (newFilters.page !== undefined || newFilters.pageSize !== undefined || newFilters.sortBy !== undefined) {
      setFilters(prev => ({ ...prev, ...newFilters }));
      setAppliedFilters(prev => ({ ...prev, ...newFilters }));
    } else {
      setAppliedFilters(prev => ({ ...prev, ...newFilters }));
    }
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
      pageSize: 50
    };
    setFilters(clearedFilters);
    setAppliedFilters(clearedFilters);
  };

  // Auto-apply filters for pagination and sorting (simplified since we handle immediately now)
  useEffect(() => {
    if (appliedFilters.sortBy !== filters.sortBy || appliedFilters.pageSize !== filters.pageSize) {
      setAppliedFilters(prev => ({
        ...prev,
        sortBy: filters.sortBy,
        pageSize: filters.pageSize,
        page: 1 // Reset to page 1 when sort or page size changes
      }));
    }
  }, [filters.sortBy, filters.pageSize, appliedFilters.sortBy, appliedFilters.pageSize]);

  if (grantsError) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header lastUpdated={statsData?.lastUpdated} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-red-800 mb-2">Error Loading Data</h2>
            <p className="text-red-700">
              {grantsError.message || 'Failed to load grants data. Please try refreshing the page.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header lastUpdated={statsData?.lastUpdated} />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Navigation />
        {/* Stats Cards */}
        <div className="mb-6">
          {statsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                  <div className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-8 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <StatsCards stats={statsData || defaultStats} />
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Filter Sidebar */}
          <FilterSidebar
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onApplyFilters={handleApplyFilters}
            onClearFilters={handleClearFilters}
          />

          {/* Main Content */}
          <MainContent
            grants={grantsData?.grants || []}
            total={grantsData?.total || 0}
            filters={appliedFilters}
            onFiltersChange={handleAppliedFiltersChange}
            isLoading={grantsLoading}
          />
        </div>
      </div>
    </div>
  );
}
