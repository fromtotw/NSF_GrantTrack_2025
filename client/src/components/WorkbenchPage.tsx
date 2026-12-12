import type { ReactNode } from 'react';
import Header from './Header';
import Navigation from './Navigation';

interface WorkbenchProps {
  section: string;
  title: string;
  description: string;
  children: ReactNode;
  action?: ReactNode;
  wide?: boolean;
}

export default function WorkbenchPage({ section, title, description, children, action, wide }: WorkbenchProps) {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-[1480px] px-4 pb-14 pt-6 sm:px-5 lg:px-8">
        <Navigation />
        <div className={`mx-auto pt-3 lg:pt-6 ${wide ? '' : 'max-w-[1080px]'}`}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.17em] text-[#526e78]">
                <span className="h-px w-5 bg-[#75a5a2]" />{section}
              </div>
              <h1 className="wb-display text-[25px] font-semibold tracking-[-.045em]">{title}</h1>
              <p className="mt-1 text-sm text-[#566a75]">{description}</p>
            </div>
            {action}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
