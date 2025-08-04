import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { FilterState } from '@/types/filters';

interface FilterSidebarProps {
  filters: FilterState;
  onFiltersChange: (filters: Partial<FilterState>) => void;
  onApplyFilters: () => void;
  onClearFilters: () => void;
}

export default function FilterSidebar({ 
  filters, 
  onFiltersChange, 
  onApplyFilters, 
  onClearFilters 
}: FilterSidebarProps) {
  const [programsExpanded, setProgramsExpanded] = useState(true);

  // Fetch current month statistics for fund programs
  const { data: currentMonthStats } = useQuery({
    queryKey: ['/api/stats/current-month'],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Use real data from current month, with fallback to empty array
  const fundPrograms = currentMonthStats?.fundPrograms?.slice(0, 6) || [];

  const amountRanges = [
    { label: 'Under $100K', value: 'under-100k' },
    { label: '$100K - $500K', value: '100k-500k' },
    { label: '$500K+', value: '500k-plus' }
  ];

  const states = [
    { code: 'CA', name: 'California', count: 18 },
    { code: 'NY', name: 'New York', count: 12 },
    { code: 'TX', name: 'Texas', count: 15 },
    { code: 'MA', name: 'Massachusetts', count: 9 },
    { code: 'FL', name: 'Florida', count: 8 }
  ];

  const handleProgramToggle = (programName: string) => {
    const currentPrograms = filters.fundPrograms || [];
    const newPrograms = currentPrograms.includes(programName)
      ? currentPrograms.filter(p => p !== programName)
      : [...currentPrograms, programName];
    
    onFiltersChange({ fundPrograms: newPrograms });
  };

  const handleAmountRangeChange = (range: string) => {
    let minAmount, maxAmount;
    
    switch (range) {
      case 'under-100k':
        minAmount = undefined;
        maxAmount = 100000;
        break;
      case '100k-500k':
        minAmount = 100000;
        maxAmount = 500000;
        break;
      case '500k-plus':
        minAmount = 500000;
        maxAmount = undefined;
        break;
      default:
        minAmount = undefined;
        maxAmount = undefined;
    }
    
    onFiltersChange({ 
      amountRange: range, 
      minAmount, 
      maxAmount 
    });
  };

  return (
    <Card className="w-full lg:w-80 flex-shrink-0 sticky top-24">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg">Search & Filter</CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Search Section */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
            <Input
              type="text"
              placeholder="Search grants, investigators, institutions..."
              className="pl-10"
              value={filters.searchQuery}
              onChange={(e) => onFiltersChange({ searchQuery: e.target.value })}
            />
          </div>
          
          <Button variant="link" className="text-primary text-sm p-0 h-auto">
            <Settings className="w-4 h-4 mr-1" />
            Advanced Search
          </Button>
        </div>

        {/* Date Range Filter */}
        <div className="space-y-3">
          <Label className="font-medium">Award Date Range</Label>
          <div className="space-y-3">
            <div>
              <Label className="text-sm text-gray-600">From</Label>
              <Input
                type="date"
                className="text-sm"
                value={filters.dateFrom}
                onChange={(e) => onFiltersChange({ dateFrom: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-sm text-gray-600">To</Label>
              <Input
                type="date"
                className="text-sm"
                value={filters.dateTo}
                onChange={(e) => onFiltersChange({ dateTo: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Fund Program Categories */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="font-medium">Fund Programs</Label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setProgramsExpanded(!programsExpanded)}
              className="p-0 h-auto text-gray-400 hover:text-gray-600"
            >
              {programsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>
          
          {programsExpanded && (
            <div className="space-y-2">
              {fundPrograms.length > 0 ? (
                fundPrograms.map((program) => (
                  <div key={program.name} className="flex items-center space-x-2">
                    <Checkbox
                      id={program.name}
                      checked={filters.fundPrograms?.includes(program.name) || false}
                      onCheckedChange={() => handleProgramToggle(program.name)}
                    />
                    <Label htmlFor={program.name} className="text-sm cursor-pointer">
                      {program.name} ({program.count})
                    </Label>
                  </div>
                ))
              ) : (
                <div className="text-sm text-gray-500">Loading current month data...</div>
              )}
              {currentMonthStats?.fundPrograms && currentMonthStats.fundPrograms.length > 6 && (
                <Button variant="link" className="text-primary text-sm p-0 h-auto">
                  Show all ({currentMonthStats.fundPrograms.length - 6} more)
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Funding Amount Filter */}
        <div className="space-y-3">
          <Label className="font-medium">Funding Amount</Label>
          <div className="space-y-3">
            <div className="flex space-x-2">
              <Input
                type="number"
                placeholder="Min"
                value={filters.minAmount || ''}
                onChange={(e) => onFiltersChange({ 
                  minAmount: e.target.value ? Number(e.target.value) : undefined 
                })}
                className="text-sm"
              />
              <Input
                type="number"
                placeholder="Max"
                value={filters.maxAmount || ''}
                onChange={(e) => onFiltersChange({ 
                  maxAmount: e.target.value ? Number(e.target.value) : undefined 
                })}
                className="text-sm"
              />
            </div>
            
            <div className="space-y-2">
              {amountRanges.map((range) => (
                <div key={range.value} className="flex items-center space-x-2">
                  <input
                    type="radio"
                    name="amountRange"
                    id={range.value}
                    checked={filters.amountRange === range.value}
                    onChange={() => handleAmountRangeChange(range.value)}
                    className="text-primary focus:ring-primary"
                  />
                  <Label htmlFor={range.value} className="text-sm cursor-pointer">
                    {range.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* State Filter */}
        <div className="space-y-3">
          <Label className="font-medium">State</Label>
          <Select
            value={filters.selectedState || 'all'}
            onValueChange={(value) => onFiltersChange({ selectedState: value === 'all' ? '' : value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="All States" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All States</SelectItem>
              {states.map((state) => (
                <SelectItem key={state.code} value={state.code}>
                  {state.name} ({state.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Filter Actions */}
        <div className="flex space-x-2 pt-4">
          <Button onClick={onApplyFilters} className="flex-1">
            Apply Filters
          </Button>
          <Button variant="outline" onClick={onClearFilters}>
            Clear
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
