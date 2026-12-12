import { Link, useLocation } from "wouter";
import { Activity, Sparkles, Bell, CircleHelp } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Navigation() {
  const [location] = useLocation();

  const navItems = [
    {
      path: "/",
      label: "Dashboard",
      icon: Activity,
    },
    {
      path: "/agent",
      label: "Demo AI Agent",
      icon: Sparkles,
    },
    {
      path: "/grant-alerts",
      label: "My AI Tracker Agent",
      icon: Bell,
    },
  ];

  return (
    <div className="wb-appear mb-5 flex flex-wrap items-center justify-between gap-4">
      <nav
        className="flex flex-wrap items-center gap-1 rounded-lg border border-[#dce4e7] bg-white p-1"
        aria-label="Main navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.path;

          return (
            <Link key={item.path} href={item.path} aria-current={isActive ? "page" : undefined}
                className={cn(
                  "wb-button wb-focus flex items-center gap-2 rounded-md px-2 sm:px-3.5 py-2 text-[11px] sm:text-[12px]",
                  isActive
                    ? "bg-[#e8f0ef] font-semibold text-[#174d56]"
                    : "font-medium text-[#72828a] hover:bg-[#f4f7f7] hover:text-[#345461]"
                )}
                data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <Icon className="hidden sm:block h-3.5 w-3.5" />
                <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="hidden items-center gap-2 text-[11px] text-[#84929a] sm:flex">
        <CircleHelp className="hidden sm:block h-3.5 w-3.5" />
        <span>Award records from NSF public data</span>
      </div>
    </div>
  );
}
