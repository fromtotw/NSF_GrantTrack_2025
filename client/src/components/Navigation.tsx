import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Brain, Database, Bell } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Navigation() {
  const [location] = useLocation();

  const navItems = [
    {
      path: "/",
      label: "Dashboard",
      icon: Database,
      description: "Browse and filter NSF grants"
    },
    {
      path: "/agent",
      label: "Demo AI Agent",
      icon: Brain,
      description: "Automated grant analysis"
    },
    {
      path: "/grant-alerts",
      label: "My AI Tracker Agent",
      icon: Bell,
      description: "Notification subscriptions"
    }
  ];

  return (
    <nav className="flex items-center gap-2 mb-6">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = location === item.path;
        
        return (
          <Link key={item.path} href={item.path}>
            <Button
              variant={isActive ? "default" : "outline"}
              className={cn(
                "flex items-center gap-2 h-10",
                isActive && "bg-primary text-primary-foreground"
              )}
              data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
            >
              <Icon className="h-4 w-4" />
              <span className="font-medium">{item.label}</span>
            </Button>
          </Link>
        );
      })}
    </nav>
  );
}