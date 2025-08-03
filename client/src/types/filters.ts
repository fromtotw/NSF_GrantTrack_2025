export interface FilterState {
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  fundPrograms: string[];
  minAmount: number | undefined;
  maxAmount: number | undefined;
  selectedState: string;
  amountRange: string;
  sortBy: 'date' | 'amount' | 'title' | 'institution';
  page: number;
  pageSize: number;
}

export interface ProgramFilter {
  name: string;
  count: number;
  checked: boolean;
}

export interface AmountRangeFilter {
  label: string;
  value: string;
  count: number;
}
