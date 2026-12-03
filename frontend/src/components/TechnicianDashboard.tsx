import React from 'react';
import { Wrench, Package, ClipboardCheck, Zap, Activity, LogOut } from 'lucide-react';
import { AuthService } from '../services/authService';
import { useTechnicianDashboard } from './technician/useTechnicianDashboard';
import { TechnicianJobsTab } from './technician/TechnicianJobsTab';
import { TechnicianJobDetailTab } from './technician/TechnicianJobDetailTab';
import { TechnicianInspectionTab } from './technician/TechnicianInspectionTab';
import { TechnicianPartsTab } from './technician/TechnicianPartsTab';
import { TechnicianRequestApprovalModal } from './technician/TechnicianRequestApprovalModal';

export const TechnicianDashboard: React.FC = () => {
  const m = useTechnicianDashboard();
  const { navigate, techUser, activeTab, setActiveTab, jobCards, selectedJob, showAddWorkModal } = m;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-24 space-y-10">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3 mb-5">
            <span className="w-7 h-px bg-[#ff5500]" />
            <span className="eyebrow flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5" />
              Technician workspace
            </span>
          </div>
          <h1 className="text-4xl sm:text-5xl text-white leading-[1.05] mb-4">
            {techUser?.name ? `Hello, ${techUser.name.split(' ')[0]}` : 'Technician workspace'}
          </h1>
          <p className="text-base text-neutral-400 leading-relaxed">
            Your assigned job cards, inspections, parts requests and bay diagnostics.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-5 py-2.5 rounded-2xl bg-[#141416] border border-white/[0.06] text-right">
            <span className="text-xs text-neutral-400 block">Queue</span>
            <span className="text-lg font-display text-white">
              {jobCards.filter((j) => j.jobStatus !== 'COMPLETED').length} active jobs
            </span>
          </div>
          <button
            onClick={() => {
              AuthService.logout();
              navigate('/login');
            }}
            className="px-5 py-2.5 rounded-full text-neutral-300 hover:text-white font-medium text-sm border border-white/15 hover:border-white/30 transition-colors flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex border-b border-white/10 gap-1 overflow-x-auto">
        {[
          { id: 'jobs', label: `Assigned Job Cards (${jobCards.length})`, icon: Wrench },
          { id: 'job-detail', label: 'Active Job Card Execution', icon: Activity },
          { id: 'inspection', label: 'Digital Vehicle Inspection (DVI)', icon: ClipboardCheck },
          { id: 'parts', label: 'Workshop Parts Catalog', icon: Package },
          { id: 'bay', label: 'Bay Telemetry & Diagnostics', icon: Zap }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 text-sm border-b-2 -mb-px transition-colors shrink-0 ${
                isActive
                  ? 'border-[#ff5500] text-white font-medium'
                  : 'border-transparent text-neutral-400 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#ff5500]' : 'text-neutral-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ASSIGNED JOBS LIST */}
      {activeTab === 'jobs' && <TechnicianJobsTab m={m} />}

      {/* TAB 2: ACTIVE JOB CARD EXECUTION */}
      {activeTab === 'job-detail' && selectedJob && <TechnicianJobDetailTab m={m} />}

      {/* TAB 3: DIGITAL VEHICLE INSPECTION (DVI) */}
      {activeTab === 'inspection' && <TechnicianInspectionTab m={m} />}

      {/* TAB 4: WORKSHOP PARTS INVENTORY */}
      {activeTab === 'parts' && <TechnicianPartsTab m={m} />}

      {/* TAB 5: BAY STATUS & TELEMETRY */}
      {activeTab === 'bay' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-[#141416] border border-white/10 space-y-1">
              <span className="text-xs font-tech text-neutral-400">Active Bay Station</span>
              <h3 className="text-2xl font-bold text-white font-tech">Bay 01 - Diagnostics</h3>
              <p className="text-xs text-emerald-400">Hydraulic lift: Calibrated • OBD: Online</p>
            </div>
            <div className="p-5 rounded-2xl bg-[#141416] border border-white/10 space-y-1">
              <span className="text-xs font-tech text-neutral-400">Shift Elapsed</span>
              <h3 className="text-2xl font-bold text-white font-tech">5 hrs 20 mins</h3>
              <p className="text-xs text-neutral-400">Scheduled: 09:00 AM - 06:30 PM</p>
            </div>
            <div className="p-5 rounded-2xl bg-[#141416] border border-white/10 space-y-1">
              <span className="text-xs font-tech text-neutral-400">Quality Pass Rate</span>
              <h3 className="text-2xl font-bold text-[#ff5500] font-tech">99.2%</h3>
              <p className="text-xs text-neutral-400">Zero customer returns (Last 90 days)</p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REQUEST EXTRA WORK APPROVAL */}
      {showAddWorkModal && selectedJob && <TechnicianRequestApprovalModal m={m} />}
    </div>
  );
};
