import { type TechnicianDashboardModel } from './useTechnicianDashboard';
import { TechnicianJobHeader } from './TechnicianJobHeader';
import { TechnicianJobWorkLog } from './TechnicianJobWorkLog';
import { TechnicianJobParts } from './TechnicianJobParts';
import { TechnicianJobApprovals } from './TechnicianJobApprovals';
import { TechnicianJobPhotos } from './TechnicianJobPhotos';

export const TechnicianJobDetailTab = ({ m }: { m: TechnicianDashboardModel }) => {
  const { selectedJob, activeTab } = m;
  if (!(activeTab === 'job-detail' && selectedJob)) return null;
  return (
    <div className="space-y-6">
      {/* Active Job Hero Bar */}
      <TechnicianJobHeader m={m} job={selectedJob} />

      {/* Diagnosis & Labour Sections */}
      <TechnicianJobWorkLog m={m} job={selectedJob} />

      {/* Parts Requisition for this Job */}
      <TechnicianJobParts m={m} job={selectedJob} />

      {/* Additional Work Discovered / Customer Approvals */}
      <TechnicianJobApprovals m={m} job={selectedJob} />

      {/* Photo Attachments */}
      <TechnicianJobPhotos m={m} job={selectedJob} />
    </div>
  );
};
