import { GrantStats } from '@shared/schema';

interface StatsCardsProps {
  stats: GrantStats;
}

export default function StatsCards({ stats }: StatsCardsProps) {
  const formatCurrency = (amount: number) => {
    if (amount >= 1_000_000_000) {
      return `$${(amount / 1_000_000_000).toFixed(2)}B`;
    } else if (amount >= 1_000_000) {
      return `$${(amount / 1_000_000).toFixed(1)}M`;
    } else if (amount >= 1_000) {
      return `$${(amount / 1_000).toFixed(1)}K`;
    }
    return `$${amount.toLocaleString()}`;
  };

  const items = [
    {
      symbol: "01",
      label: "Total grants",
      value: stats.totalGrants.toLocaleString(),
      note: "Across active and completed awards",
    },
    {
      symbol: "02",
      label: "Total funding",
      value: formatCurrency(stats.totalFunding),
      note: "Cumulative obligation amount",
    },
    {
      symbol: "03",
      label: "Institutions",
      value: stats.uniqueInstitutions.toLocaleString(),
      note: "Awardee organizations",
    },
    {
      symbol: "04",
      label: "Awards · last 30 days",
      value: stats.newGrants.toLocaleString(),
      note: "Newly indexed records",
    },
  ];

  return (
    <section className="wb-appear-delay overflow-hidden rounded-xl border border-[#d8e2e4] bg-white wb-panel-shadow">
      <div className="grid grid-cols-2 divide-x divide-y divide-[#e8edef] lg:grid-cols-[1.1fr_1.35fr_1fr_1fr] lg:divide-y-0">
        {items.map((item) => (
          <div key={item.symbol} className="relative px-4 py-4 sm:px-5 sm:py-[18px]">
            <span className="wb-mono absolute right-4 top-4 text-[9px] text-[#b3c0c3]">
              {item.symbol}
            </span>
            <div className="pr-6 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#788991]">
              {item.label}
            </div>
            <div className="wb-display mt-1.5 text-[24px] font-semibold tracking-[-0.055em] text-[#203642] sm:text-[27px]">
              {item.value}
            </div>
            <div className="mt-1 text-[10px] text-[#96a2a6]">{item.note}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
