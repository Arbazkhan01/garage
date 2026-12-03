import React from 'react';
import { Wrench, Package, ClipboardCheck, Gauge, Activity, TrendingUp } from 'lucide-react';
import { AuthService } from '../services/authService';
import { PortalShell } from './portal/PortalShell';
import type { PortalNavGroup } from './portal/PortalShell';
import { useTechnicianDashboard } from './technician/useTechnicianDashboard';
import { TechnicianJobsTab } from './technician/TechnicianJobsTab';
import { TechnicianJobDetailTab } from './technician/TechnicianJobDetailTab';
import { TechnicianInspectionTab } from './technician/TechnicianInspectionTab';
import { TechnicianPartsTab } from './technician/TechnicianPartsTab';
import { TechnicianBayTab } from './technician/TechnicianBayTab';
import { TechnicianPerformanceTab } from './technician/TechnicianPerformanceTab';
import { useTechnicianSummary } from './technician/useTechnicianSummary';
import { TechnicianRequestApprovalModal } from './technician/TechnicianRequestApprovalModal';

type TechTab = 'jobs' | 'job-detail' | 'inspection' | 'parts' | 'bay' | 'performance';

export const TechnicianDashboard: React.FC = () => {
  const m = useTechnicianDashboard();
  const { navigate, techUser, activeTab, setActiveTab, jobCards, selectedJob, showAddWorkModal } = m;
  const openJobs = jobCards.filter((j) => j.jobStatus !== 'COMPLETED').length;
  const summary = useTechnicianSummary(activeTab === 'bay' || activeTab === 'performance');
  const openJob = (id: string) => {
    const job = jobCards.find((j) => j.id === id);
    if (job) m.handleSelectJob(job);
  };

  const groups: PortalNavGroup[] = [
    {
      label: 'My work',
      items: [
        { id: 'jobs', label: 'Job queue', icon: Wrench, count: openJobs, description: 'Job cards assigned to you. Pick one to start work.' },
        {
          id: 'job-detail',
          label: 'Current job',
          icon: Activity,
          description: selectedJob
            ? `${selectedJob.vehicleBrand} ${selectedJob.vehicleModel} · ${selectedJob.vehicleRegNumber}`
            : 'Work log, parts and approvals.',
        },
        { id: 'inspection', label: 'Vehicle inspection', icon: ClipboardCheck, description: 'Digital check-up with photos for the customer.' },
      ],
    },
    {
      label: 'Workshop',
      items: [
        { id: 'parts', label: 'Parts catalogue', icon: Package, description: 'Look up parts and stock before you request them.' },
        { id: 'bay', label: 'Bay status', icon: Gauge, description: 'Your bay and shift at a glance.' },
        { id: 'performance', label: 'My performance', icon: TrendingUp, description: 'Jobs finished, time per job and quality checks.' },
      ],
    },
  ];

  return (
    <PortalShell
      area="Technician workspace"
      groups={groups}
      activeId={activeTab}
      onSelect={(id) => setActiveTab(id as TechTab)}
      user={{ name: techUser?.name ?? 'Technician', email: techUser?.email, avatar: techUser?.avatar }}
      onSignOut={() => {
        AuthService.logout();
        navigate('/login');
      }}
      actions={
        <span className="px-3 py-1.5 rounded-lg bg-white/[0.06] text-sm text-neutral-300 tabular-nums">
          <span className="text-white font-semibold">{openJobs}</span> open
        </span>
      }
    >
      {activeTab === 'jobs' && <TechnicianJobsTab m={m} />}
      {activeTab === 'job-detail' &&
        (selectedJob ? (
          <TechnicianJobDetailTab m={m} />
        ) : (
          <div role="status" className="rounded-xl border border-dashed border-white/10 py-16 px-6 text-center">
            <Activity aria-hidden="true" className="w-8 h-8 text-neutral-600 mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-white">No job selected</h2>
            <p className="mt-1 text-sm text-neutral-400">Pick a job card from your queue to start work.</p>
            <button
              onClick={() => setActiveTab('jobs')}
              className="mt-5 px-4 py-2 rounded-lg bg-[#ff5500] hover:bg-[#ff6a1a] text-white text-sm font-semibold transition-colors"
            >
              Open job queue
            </button>
          </div>
        ))}
      {activeTab === 'inspection' && <TechnicianInspectionTab m={m} />}
      {activeTab === 'parts' && <TechnicianPartsTab m={m} />}
      {activeTab === 'bay' && <TechnicianBayTab s={summary} onOpenJob={openJob} />}
      {activeTab === 'performance' && <TechnicianPerformanceTab s={summary} />}

      {showAddWorkModal && selectedJob && <TechnicianRequestApprovalModal m={m} />}
    </PortalShell>
  );
};
