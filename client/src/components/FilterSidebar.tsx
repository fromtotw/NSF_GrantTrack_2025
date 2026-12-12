import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Search, SlidersHorizontal, ChevronDown, Sparkles } from 'lucide-react';
import { FilterState } from '@/types/filters';

interface FilterSidebarProps {
  filters: FilterState;
  onFiltersChange: (filters: Partial<FilterState>) => void;
  onApplyFilters: () => void;
  onClearFilters: () => void;
}

const US_STATES = [
  { code: 'CA', name: 'California' },
  { code: 'NY', name: 'New York' },
  { code: 'TX', name: 'Texas' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'IL', name: 'Illinois' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'MI', name: 'Michigan' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'OH', name: 'Ohio' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'IN', name: 'Indiana' },
  { code: 'CO', name: 'Colorado' },
  { code: 'MD', name: 'Maryland' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'OR', name: 'Oregon' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'WI', name: 'Wisconsin' },
];

const AMOUNT_PRESETS = [
  { label: 'Under $100K', value: 'under-100k', min: undefined, max: 100000 },
  { label: '$100K – $500K', value: '100k-500k', min: 100000, max: 500000 },
  { label: '$500K+', value: '500k-plus', min: 500000, max: undefined },
];

export default function FilterSidebar({
  filters,
  onFiltersChange,
  onApplyFilters,
  onClearFilters,
}: FilterSidebarProps) {
  const [expanded, setExpanded] = useState({
    dates: true,
    programs: true,
    amount: false,
    geography: false,
  });
  const [programSearch, setProgramSearch] = useState('');

  const { data: allFundPrograms = [], isLoading: fundProgramsLoading } = useQuery<string[]>({
    queryKey: ['/api/fund-programs'],
  });

  const filteredFundPrograms = allFundPrograms
    .filter((program) => program.toLowerCase().includes(programSearch.toLowerCase()))
    .slice(0, 50);

  const toggleSection = (key: keyof typeof expanded) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleProgramToggle = (programName: string) => {
    const currentPrograms = filters.fundPrograms || [];
    const newPrograms = currentPrograms.includes(programName)
      ? currentPrograms.filter((p) => p !== programName)
      : [...currentPrograms, programName];

    onFiltersChange({ fundPrograms: newPrograms });
  };

  const handleAmountPreset = (preset: (typeof AMOUNT_PRESETS)[number]) => {
    if (filters.amountRange === preset.value) {
      onFiltersChange({ amountRange: '', minAmount: undefined, maxAmount: undefined });
    } else {
      onFiltersChange({
        amountRange: preset.value,
        minAmount: preset.min,
        maxAmount: preset.max,
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onApplyFilters();
    }
  };

  return (
    <aside className="wb-panel-shadow w-full rounded-xl border border-[#dce4e7] bg-white lg:sticky lg:top-[88px]">
      <div className="flex items-center justify-between border-b border-[#e7edef] px-4 py-3.5">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[#263b47]">
          <SlidersHorizontal size={15} className="text-[#47747a]" />
          Refine records
        </div>
        <button
          type="button"
          onClick={onClearFilters}
          className="wb-button text-[11px] font-medium text-[#72838b] hover:text-[#174d56]"
        >
          Clear all
        </button>
      </div>

      {/* Search */}
      <div className="border-b border-[#e7edef] p-3.5">
        <label className="relative block">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91a0a7]"
          />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => onFiltersChange({ searchQuery: e.target.value })}
            onKeyDown={handleKeyDown}
            placeholder="Search awards, PIs, institutions"
            className="wb-focus h-10 w-full rounded-md border border-[#dce4e7] bg-[#fbfcfc] pl-9 pr-3 text-[12px] text-[#2b414d] placeholder:text-[#98a5ab] focus:border-[#86aaa7] focus:outline-none"
          />
        </label>
        <p className="mt-2 px-0.5 text-[10px] text-[#93a0a6]">
          Search title, investigator, institution, or ID
        </p>
      </div>

      {/* Award Date Range */}
      <FilterSection
        title="Award date range"
        open={expanded.dates}
        onToggle={() => toggleSection('dates')}
        count={(filters.dateFrom ? 1 : 0) + (filters.dateTo ? 1 : 0)}
      >
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[10px] font-medium text-[#829199]">
            From
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => onFiltersChange({ dateFrom: e.target.value })}
              className="wb-focus mt-1.5 h-9 w-full min-w-0 rounded-md border border-[#dce4e7] bg-white px-2 text-[10px] text-[#50646e] focus:border-[#86aaa7] focus:outline-none"
            />
          </label>
          <label className="block text-[10px] font-medium text-[#829199]">
            To
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => onFiltersChange({ dateTo: e.target.value })}
              className="wb-focus mt-1.5 h-9 w-full min-w-0 rounded-md border border-[#dce4e7] bg-white px-2 text-[10px] text-[#50646e] focus:border-[#86aaa7] focus:outline-none"
            />
          </label>
        </div>
      </FilterSection>

      {/* Fund Programs */}
      <FilterSection
        title="Fund programs"
        open={expanded.programs}
        onToggle={() => toggleSection('programs')}
        count={filters.fundPrograms?.length || 0}
      >
        <div className="space-y-2">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#9aa8af]"
            />
            <input
              type="text"
              value={programSearch}
              onChange={(e) => setProgramSearch(e.target.value)}
              placeholder="Filter programs..."
              className="wb-focus h-8 w-full rounded-md border border-[#dce4e7] bg-[#fbfcfc] pl-8 pr-2.5 text-[11px] text-[#2b414d] placeholder:text-[#9ca9af] focus:border-[#86aaa7] focus:outline-none"
            />
          </div>

          <div className="wb-scrollbar max-h-[194px] space-y-0.5 overflow-auto pr-1">
            {fundProgramsLoading ? (
              <div className="py-2 text-[11px] text-[#8a9aa5]">Loading programs…</div>
            ) : filteredFundPrograms.length === 0 ? (
              <div className="py-2 text-[11px] text-[#8a9aa5]">
                {programSearch ? 'No matching programs' : 'No programs available'}
              </div>
            ) : (
              filteredFundPrograms.map((program) => (
                <label
                  key={program}
                  className="flex cursor-pointer items-start gap-2.5 rounded px-1.5 py-1.5 text-[11px] leading-[1.35] text-[#566a75] hover:bg-[#f4f8f7]"
                >
                  <input
                    type="checkbox"
                    checked={filters.fundPrograms?.includes(program) || false}
                    onChange={() => handleProgramToggle(program)}
                    className="mt-[1px] h-3.5 w-3.5 shrink-0 accent-[#174d56]"
                  />
                  <span className="break-words">{program}</span>
                </label>
              ))
            )}
          </div>
        </div>
      </FilterSection>

      {/* Funding Amount */}
      <FilterSection
        title="Funding amount"
        open={expanded.amount}
        onToggle={() => toggleSection('amount')}
        count={filters.minAmount !== undefined || filters.maxAmount !== undefined ? 1 : 0}
      >
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[10px] font-medium text-[#829199]">
              Minimum
              <div className="mt-1.5 flex h-9 items-center rounded-md border border-[#dce4e7] bg-white px-2 focus-within:border-[#86aaa7]">
                <span className="wb-mono text-[10px] text-[#98a4a9]">$</span>
                <input
                  inputMode="numeric"
                  type="number"
                  min="0"
                  value={filters.minAmount ?? ''}
                  onChange={(e) =>
                    onFiltersChange({
                      minAmount: e.target.value ? Number(e.target.value) : undefined,
                      amountRange: '',
                    })
                  }
                  onKeyDown={handleKeyDown}
                  placeholder="Any"
                  className="wb-mono wb-focus w-full min-w-0 border-0 bg-transparent pl-1 text-[10px] text-[#50646e] outline-none placeholder:text-[#a6b0b4]"
                />
              </div>
            </label>
            <label className="block text-[10px] font-medium text-[#829199]">
              Maximum
              <div className="mt-1.5 flex h-9 items-center rounded-md border border-[#dce4e7] bg-white px-2 focus-within:border-[#86aaa7]">
                <span className="wb-mono text-[10px] text-[#98a4a9]">$</span>
                <input
                  inputMode="numeric"
                  type="number"
                  min="0"
                  value={filters.maxAmount ?? ''}
                  onChange={(e) =>
                    onFiltersChange({
                      maxAmount: e.target.value ? Number(e.target.value) : undefined,
                      amountRange: '',
                    })
                  }
                  onKeyDown={handleKeyDown}
                  placeholder="Any"
                  className="wb-mono wb-focus w-full min-w-0 border-0 bg-transparent pl-1 text-[10px] text-[#50646e] outline-none placeholder:text-[#a6b0b4]"
                />
              </div>
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {AMOUNT_PRESETS.map((preset) => {
              const active = filters.amountRange === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handleAmountPreset(preset)}
                  className={`wb-button rounded-md border px-2 py-1 text-[10px] font-medium ${
                    active
                      ? 'border-[#174d56] bg-[#e8f0ef] text-[#174d56]'
                      : 'border-[#dce4e7] bg-[#fbfcfc] text-[#637780] hover:bg-[#f1f6f5]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </FilterSection>

      {/* Awardee State */}
      <FilterSection
        title="Awardee state"
        open={expanded.geography}
        onToggle={() => toggleSection('geography')}
        count={filters.selectedState ? 1 : 0}
      >
        <label className="block text-[10px] font-medium text-[#829199]">
          State / territory
          <select
            value={filters.selectedState || ''}
            onChange={(e) => onFiltersChange({ selectedState: e.target.value })}
            className="wb-focus mt-1.5 h-9 w-full rounded-md border border-[#dce4e7] bg-white px-2.5 text-[12px] text-[#40545f] focus:border-[#86aaa7] focus:outline-none"
          >
            <option value="">All locations</option>
            {US_STATES.map((state) => (
              <option key={state.code} value={state.code}>
                {state.name} ({state.code})
              </option>
            ))}
          </select>
        </label>
      </FilterSection>

      {/* Actions */}
      <div className="space-y-2.5 p-4">
        <button
          type="button"
          onClick={onApplyFilters}
          className="wb-button wb-focus flex h-9 w-full items-center justify-center rounded-md bg-[#174d56] text-[12px] font-semibold text-white hover:bg-[#103f47]"
          data-testid="button-apply-filters"
        >
          Apply filters
        </button>

        <Link
          href="/grant-alerts"
          className="wb-button flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-[#b8cdcd] bg-[#f7faf9] py-2.5 text-[11px] font-semibold text-[#35696b] hover:bg-[#eef5f3]"
        >
          <Sparkles size={13} />
          Track this filter with AI
        </Link>
      </div>
    </aside>
  );
}

function FilterSection({
  title,
  open,
  onToggle,
  count,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  count: number;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-[#e8edef]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="wb-button flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-[11px] font-semibold text-[#405560]">
          {title}
          {count > 0 && (
            <span className="wb-mono flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#e7f0ee] px-1 text-[9px] text-[#3d706c]">
              {count}
            </span>
          )}
        </span>
        <ChevronDown
          size={14}
          className={`text-[#91a0a5] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  );
}
