import { NSFGrant } from '@shared/schema';
import { MapPin, Clock3, ArrowRight } from 'lucide-react';

interface GrantCardProps {
  grant: NSFGrant;
  isNew?: boolean;
  onSelect?: (grant: NSFGrant) => void;
}

export default function GrantCard({ grant, isNew, onSelect }: GrantCardProps) {
  const formatCurrency = (amount?: string) => {
    const num = parseInt((amount || '0').replace(/[^\d]/g, ''), 10) || 0;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Date unavailable';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  };

  const getYears = () => {
    if (!grant.expDate || !grant.startDate) return null;
    const start = new Date(grant.startDate).getTime();
    const end = new Date(grant.expDate).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
    return Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24 * 365)));
  };

  const years = getYears();
  const piName = [grant.piFirstName, grant.piLastName].filter(Boolean).join(' ') || 'Principal Investigator';
  const location = [grant.awardeeCity, grant.awardeeStateCode].filter(Boolean).join(', ');

  return (
    <article
      onClick={() => onSelect?.(grant)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(grant);
        }
      }}
      tabIndex={0}
      role="button"
      className="wb-button wb-focus group grid cursor-pointer gap-3 border-b border-[#e9eeef] px-4 py-4 text-left hover:bg-[#f8fbfa] sm:px-5 sm:py-[17px] md:grid-cols-[minmax(0,1fr)_165px]"
    >
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="wb-mono text-[10px] font-medium tracking-[0.02em] text-[#758890]">
            NSF-{grant.id}
          </span>
          {isNew && (
            <span className="rounded-sm border border-[#cbe0d7] bg-[#edf6f1] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.09em] text-[#477965]">
              New
            </span>
          )}
        </div>

        <h3 className="wb-display max-w-[820px] break-words text-[13px] font-semibold leading-[1.5] tracking-[-0.012em] text-[#263b46] group-hover:text-[#155d63] sm:text-[14px]">
          {grant.title}
        </h3>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#6e8089]">
          <span className="font-medium text-[#526872]">{piName}</span>
          {grant.awardeeName && <span>{grant.awardeeName}</span>}
          {location && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={11} className="shrink-0" />
              {location}
            </span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {grant.category && (
            <span className="rounded-sm border border-[#dbe5e5] bg-[#f6f9f8] px-2 py-1 text-[10px] text-[#587078]">
              {grant.category}
            </span>
          )}
          {grant.fundProgramName && (
            <span className="text-[10px] text-[#87959b]">{grant.fundProgramName}</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#eff2f2] pt-3 md:flex-col md:items-end md:justify-center md:border-0 md:pt-0">
        <div className="md:text-right">
          <div className="wb-mono text-[14px] font-medium tracking-[-0.04em] text-[#243a45]">
            {formatCurrency(grant.fundsObligatedAmt)}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#839198] md:justify-end">
            {years !== null && (
              <>
                <Clock3 size={11} className="shrink-0" />
                <span>
                  {years} {years === 1 ? 'year' : 'years'}
                </span>
                <span className="text-[#c0c9cb]">·</span>
              </>
            )}
            <span>{formatDate(grant.date)}</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#47777a] group-hover:text-[#174d56] md:mt-2">
          View award <ArrowRight size={12} />
        </span>
      </div>
    </article>
  );
}
