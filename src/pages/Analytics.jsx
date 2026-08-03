import React from 'react';
import Sidebar from '../components/layout/Sidebar';
import { BarChart3 } from 'lucide-react';

function Analytics() {
  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-white w-full max-w-full overflow-x-hidden">
      <Sidebar />
      <main className="flex-1 w-full min-w-0 ml-0 lg:ml-72 p-4 sm:p-6 md:p-10 lg:p-14 pt-20 lg:pt-10 pb-24 lg:pb-14">
        <header className="mb-8 sm:mb-12">
          <p className="text-slate-500 font-bold uppercase text-[10px] sm:text-[11px] tracking-[0.4em] mb-2">Deep Intelligence</p>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black italic uppercase tracking-tighter leading-none">Performance <span className="text-indigo-600">Analytics.</span></h1>
        </header>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-[2.5rem] p-6 sm:p-12 text-center h-80 sm:h-96 flex flex-col items-center justify-center border-dashed">
          <BarChart3 size={48} className="text-slate-800 mb-4" />
          <p className="text-slate-500 font-black uppercase text-xs tracking-widest italic opacity-50">Advanced Reports Under Development</p>
        </div>
      </main>
    </div>
  );
}

export default Analytics;