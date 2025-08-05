import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download } from 'lucide-react';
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
  isLoading?: boolean;
}

export default function MainContent({ 
  grants, 
  total, 
  filters, 
  onFiltersChange,
  isLoading 
}: MainContentProps) {
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const totalPages = Math.ceil(total / filters.pageSize);
  const startRecord = (filters.page - 1) * filters.pageSize + 1;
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
        title: "Export successful",
        description: "Grant data has been exported to CSV file",
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: "Failed to export grant data",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    onFiltersChange({ page: newPage });
  };

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    
    let start = Math.max(1, filters.page - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    return pages;
  };

  // Check if a grant is "new" (awarded in the last 30 days)
  const isNewGrant = (grant: NSFGrant) => {
    const grantDate = new Date(grant.date);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return grantDate >= thirtyDaysAgo;
  };

  if (isLoading) {
    return (
      <div className="flex-1 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-8 bg-gray-200 rounded w-1/2"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        <Card>
          <CardContent className="p-6">
            <div className="animate-pulse space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="border-b border-gray-200 pb-4">
                  <div className="h-6 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6">
      {/* Grant Listing */}
      <Card>
        <CardHeader className="border-b border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-4 sm:space-y-0">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Recent NSF Awards</h2>
              <p className="text-sm text-gray-600 mt-1">
                Showing {total > 0 ? startRecord : 0} to {endRecord} of {total.toLocaleString()} results
              </p>
            </div>
            
            <div className="flex items-center space-x-3">
              <div className="flex items-center space-x-2">
                <label className="text-sm text-gray-600">Sort by:</label>
                <Select
                  value={filters.sortBy}
                  onValueChange={(value) => onFiltersChange({ 
                    sortBy: value as 'date' | 'amount' | 'title' | 'institution' 
                  })}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date">Award Date</SelectItem>
                    <SelectItem value="amount">Funding Amount</SelectItem>
                    <SelectItem value="title">Title</SelectItem>
                    <SelectItem value="institution">Institution</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <Button
                variant="outline"
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center space-x-2"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? 'Exporting...' : 'Export'}</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        {/* Top Pagination Controls */}
        {totalPages > 1 && grants.length > 0 && (
          <div className="p-6 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <span>Show</span>
                <Select
                  value={filters.pageSize.toString()}
                  onValueChange={(value) => onFiltersChange({ 
                    pageSize: Number(value),
                    page: 1 
                  })}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
                <span>per page</span>
              </div>
              
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(filters.page - 1)}
                  disabled={filters.page <= 1}
                  data-testid="button-previous-top"
                >
                  Previous
                </Button>
                
                <div className="flex items-center space-x-1">
                  {getPageNumbers().map((pageNum) => (
                    <Button
                      key={pageNum}
                      variant={pageNum === filters.page ? "default" : "outline"}
                      size="sm"
                      onClick={() => handlePageChange(pageNum)}
                      className="w-10"
                      data-testid={`button-page-${pageNum}-top`}
                    >
                      {pageNum}
                    </Button>
                  ))}
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(filters.page + 1)}
                  disabled={filters.page >= totalPages}
                  data-testid="button-next-top"
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}

        <CardContent className="p-0">
          {grants.length === 0 ? (
            <div className="p-12 text-center">
              <h3 className="text-lg font-medium text-gray-900 mb-2">No grants found</h3>
              <p className="text-gray-600">
                Try adjusting your filters or search terms to find grants.
              </p>
            </div>
          ) : (
            <div>
              {grants.map((grant, index) => (
                <GrantCard 
                  key={`${grant.id}-${index}`} 
                  grant={grant} 
                  isNew={isNewGrant(grant)}
                />
              ))}
            </div>
          )}

          {/* Bottom Pagination Controls */}
          {totalPages > 1 && grants.length > 0 && (
            <div className="p-6 border-t border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <span>Show</span>
                  <Select
                    value={filters.pageSize.toString()}
                    onValueChange={(value) => onFiltersChange({ 
                      pageSize: Number(value),
                      page: 1 
                    })}
                  >
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                  <span>per page</span>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(filters.page - 1)}
                    disabled={filters.page <= 1}
                    data-testid="button-previous-bottom"
                  >
                    Previous
                  </Button>
                  
                  <div className="flex items-center space-x-1">
                    {getPageNumbers().map((pageNum) => (
                      <Button
                        key={pageNum}
                        variant={pageNum === filters.page ? "default" : "outline"}
                        size="sm"
                        onClick={() => handlePageChange(pageNum)}
                        className="w-10"
                        data-testid={`button-page-${pageNum}-bottom`}
                      >
                        {pageNum}
                      </Button>
                    ))}
                  </div>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(filters.page + 1)}
                    disabled={filters.page >= totalPages}
                    data-testid="button-next-bottom"
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
