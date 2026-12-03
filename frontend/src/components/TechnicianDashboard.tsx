import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Wrench,
  Car,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  Plus,
  Package,
  Camera,
  Send,
  ShieldCheck,
  ChevronRight,
  ClipboardCheck,
  Zap,
  Activity,
  User,
  Check,
  LogOut
} from 'lucide-react';
import { JobCard, JobStatus, InventoryPart, InspectionReport } from '../types';
import { JobCardService } from '../services/jobCardService';
import { InventoryService } from '../services/inventoryService';
import { BookingService } from '../services/bookingService';
import { DataStore } from '../services/dataStore';
import { reportError } from '../services/apiClient';
import { AuthService } from '../services/authService';
import { BRAND_INFO } from '../data/automotiveData';
import { clickableProps, useDialogA11y } from './a11y';

export const TechnicianDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { jobId } = useParams<{ jobId?: string }>();
  const techUser = AuthService.getCurrentUser();

  const [activeTab, setActiveTab] = useState<'jobs' | 'job-detail' | 'inspection' | 'parts' | 'bay'>('jobs');
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobCard | null>(null);
  const [inventory, setInventory] = useState<InventoryPart[]>([]);

  // Technician Form States
  const [diagText, setDiagText] = useState('');
  const [labourDesc, setLabourDesc] = useState('');
  const [labourHours, setLabourHours] = useState(1);
  const [labourRate, setLabourRate] = useState(900);

  // Parts Request State
  const [selectedPartId, setSelectedPartId] = useState('');
  const [partQty, setPartQty] = useState(1);

  // Additional Work Request State
  const [showAddWorkModal, setShowAddWorkModal] = useState(false);
  const addWorkDialogRef = useDialogA11y<HTMLDivElement>(showAddWorkModal && selectedJob !== null, () => setShowAddWorkModal(false));
  const [addWorkDesc, setAddWorkDesc] = useState('');
  const [addWorkPartsCost, setAddWorkPartsCost] = useState(2500);
  const [addWorkLabourCost, setAddWorkLabourCost] = useState(1200);

  // Photo Upload State
  const [photoUrlInput, setPhotoUrlInput] = useState('');

  // DVI (Digital Vehicle Inspection) State
  const [dviCategories, setDviCategories] = useState([
    { name: 'Engine System & Mounts', status: 'pass', note: 'Idling smooth, oil condition nominal' },
    { name: 'Transmission & Clutch', status: 'pass', note: 'Shifts crisp, fluid level standard' },
    { name: 'Braking Hardware & Rotors', status: 'attention', note: 'Front pads at 4mm wear limit' },
    { name: 'Suspension & Bushings', status: 'pass', note: 'Struts intact, no hydraulic weep' },
    { name: 'Steering & Alignment', status: 'pass', note: 'Centering accurate, zero play' },
    { name: 'Tyres & Tread Depth', status: 'pass', note: '5.2mm tread remaining across all 4' },
    { name: 'Battery Health & Cranking', status: 'pass', note: '12.6V static, 14.1V alternator charging' },
    { name: 'Air Conditioning / HVAC', status: 'attention', note: 'Cabin filter shows dust saturation' },
    { name: 'Cooling System & Radiator', status: 'pass', note: 'Coolant boiling point test passed' },
    { name: 'Fluids & Lubricants', status: 'pass', note: 'Brake fluid moisture < 1.5%' },
    { name: 'Electrical & Onboard Sensors', status: 'pass', note: 'ECU scan returns zero active DTC codes' },
    { name: 'Exterior Lighting & Glass', status: 'pass', note: 'Bi-LED projectors aligned to spec' },
    { name: 'Underbody & Exhaust Integrity', status: 'pass', note: 'Exhaust hangers tight, no rust' }
  ]);
  const [dviSaved, setDviSaved] = useState(false);

  const loadData = () => {
    const all = JobCardService.getAllJobCards();
    setJobCards(all);
    setInventory(InventoryService.getAllParts());
    setSelectedJob((prev) => (prev ? all.find((j) => j.id === prev.id) || prev : prev));

    if (jobId) {
      const found = all.find((j) => j.id === jobId || j.jobCardNumber === jobId);
      if (found) {
        setSelectedJob(found);
        setActiveTab('job-detail');
      }
    } else if (all.length > 0 && !selectedJob) {
      setSelectedJob(all[0]);
    }
  };

  useEffect(() => {
    loadData();
    DataStore.refresh();
    return DataStore.subscribe(loadData);
  }, [jobId]);

  const handleSelectJob = (job: JobCard) => {
    setSelectedJob(job);
    setActiveTab('job-detail');
  };

  const handleStatusChange = async (status: JobStatus) => {
    if (!selectedJob) return;
    try {
      const updated = await JobCardService.updateJobStatus(selectedJob.id, status, `Technician updated status to ${status}`);
      setSelectedJob(updated);
      loadData();
    } catch (err) {
      reportError(err);
    }
  };

  const handleSaveDiagnosis = async () => {
    if (!selectedJob || !diagText.trim()) return;
    try {
      const updated = await JobCardService.addTechnicianDiagnosis(selectedJob.id, diagText);
      setSelectedJob(updated);
      setDiagText('');
      loadData();
    } catch (err) {
      reportError(err);
    }
  };

  const handleAddLabour = async () => {
    if (!selectedJob || !labourDesc.trim()) return;
    try {
      const updated = await JobCardService.addLabourToJob(selectedJob.id, {
        description: labourDesc,
        hours: labourHours,
        ratePerHour: labourRate
      });
      setSelectedJob(updated);
      setLabourDesc('');
      loadData();
    } catch (err) {
      reportError(err);
    }
  };

  const handleAddPartToJob = async () => {
    if (!selectedJob || !selectedPartId) return;
    const part = inventory.find((p) => p.id === selectedPartId);
    if (!part) return;

    try {
      // The server reserves the stock (and rejects the request if there isn't enough free stock).
      const res = await JobCardService.addPartToJob(selectedJob.id, {
        inventoryPartId: part.id,
        quantity: partQty,
        unitPrice: part.sellingPrice
      });
      setSelectedJob(res.jobCard);
      setSelectedPartId('');
      setPartQty(1);
      loadData();
    } catch (err) {
      reportError(err);
    }
  };

  const handleRequestAdditionalWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !addWorkDesc.trim()) return;

    try {
      const updated = await JobCardService.requestAdditionalWork(selectedJob.id, {
        description: addWorkDesc,
        partsCost: Number(addWorkPartsCost),
        labourCost: Number(addWorkLabourCost)
      });
      setSelectedJob(updated);
      setShowAddWorkModal(false);
      setAddWorkDesc('');
      loadData();
    } catch (err) {
      reportError(err);
    }
  };

  const handleAddPhoto = async () => {
    if (!selectedJob || !photoUrlInput.trim()) return;
    try {
      const updated = await JobCardService.addPhoto(selectedJob.id, photoUrlInput.trim());
      setSelectedJob(updated);
      setPhotoUrlInput('');
      loadData();
    } catch (err) {
      reportError(err);
    }
  };

  const handleCompleteJob = async () => {
    if (!selectedJob) return;
    if (window.confirm(`Confirm completion of Job #${selectedJob.jobCardNumber}? This will finalize the bill and notify the customer for vehicle collection.`)) {
      try {
        const res = await JobCardService.completeJob(selectedJob.id);
        setSelectedJob(res.jobCard);
        loadData();
      } catch (err) {
        reportError(err);
      }
    }
  };

  // Maps the 13-point checklist onto the 6 report categories the backend stores.
  const DVI_GROUPS: Record<string, { title: string; icon: string; names: string[] }> = {
    engine: { title: 'Engine & Powertrain', icon: 'Wrench', names: ['Engine System & Mounts', 'Transmission & Clutch', 'Cooling System & Radiator', 'Fluids & Lubricants'] },
    brakes: { title: 'Braking Dynamics', icon: 'Disc', names: ['Braking Hardware & Rotors'] },
    tyres: { title: 'Wheels & Tyres', icon: 'Compass', names: ['Tyres & Tread Depth'] },
    battery: { title: 'Electrical & Battery', icon: 'Zap', names: ['Battery Health & Cranking', 'Electrical & Onboard Sensors'] },
    suspension: { title: 'Suspension & Steering', icon: 'Activity', names: ['Suspension & Bushings', 'Steering & Alignment', 'Underbody & Exhaust Integrity'] },
    ac: { title: 'Climate & Lighting', icon: 'Wind', names: ['Air Conditioning / HVAC', 'Exterior Lighting & Glass'] }
  };

  const handleSaveDvi = async () => {
    if (!selectedJob) return;
    const toHealth = (status: string) => (status === 'pass' ? 'GOOD' : status === 'attention' ? 'ATTENTION' : 'URGENT');
    const categories: Record<string, any> = {};
    Object.entries(DVI_GROUPS).forEach(([key, group]) => {
      categories[key] = {
        title: group.title,
        icon: group.icon,
        items: dviCategories
          .filter((c) => group.names.includes(c.name))
          .map((c, i) => ({ id: `${key}-${i + 1}`, name: c.name, status: toHealth(c.status), notes: c.note }))
      };
    });
    try {
      await BookingService.saveInspectionReport({
        bookingId: selectedJob.bookingId,
        vehicleReg: selectedJob.vehicleRegNumber,
        vehicleName: `${selectedJob.vehicleBrand} ${selectedJob.vehicleModel}`,
        odometer: selectedJob.currentKm,
        categories,
        overallHealthScore: healthScore,
        technicianNotes: selectedJob.technicianDiagnosis || '',
        recommendations: dviCategories.filter((c) => c.status !== 'pass').map((c) => `${c.name}: ${c.note}`)
      } as any);
      setDviSaved(true);
      setTimeout(() => setDviSaved(false), 3000);
    } catch (err) {
      reportError(err);
    }
  };

  const healthScore = Math.round(
    (dviCategories.filter((c) => c.status === 'pass').length / dviCategories.length) * 100
  );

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
      {activeTab === 'jobs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Technician Job Queue</h2>
            <span className="text-xs text-neutral-400">Select any job card to begin diagnostic or execution</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {jobCards.map((job) => {
              const isSelected = selectedJob?.id === job.id;
              return (
                <div
                  key={job.id}
                  onClick={() => handleSelectJob(job)}
                  {...clickableProps(() => handleSelectJob(job), isSelected)}
                  className={`p-5 rounded-2xl border transition-all cursor-pointer space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5500] ${
                    isSelected
                      ? 'bg-[#ff5500]/5 border-[#ff5500]/50'
                      : 'bg-[#141416] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[#ff5500]">{job.jobCardNumber}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-tech font-bold ${
                        job.jobStatus === 'COMPLETED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : job.jobStatus === 'APPROVAL_PENDING'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-[#ff5500]/20 text-[#ff6a1a]'
                      }`}
                    >
                      {job.jobStatus.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">
                      {job.vehicleBrand} {job.vehicleModel}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-neutral-400 mt-0.5">
                      <span className="font-mono text-neutral-300">{job.vehicleRegNumber}</span>
                      <span>•</span>
                      <span>{job.serviceBay}</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 text-xs text-neutral-300 space-y-1">
                    <span className="text-[11px] font-tech text-neutral-400 block">Customer Complaint</span>
                    <p className="line-clamp-2 italic text-neutral-400">{job.customerComplaint}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                    <span className="text-neutral-400">Owner: {job.customerName}</span>
                    <span className="font-tech text-[#ff5500] font-bold flex items-center gap-1">
                      Execute Job <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVE JOB CARD EXECUTION */}
      {activeTab === 'job-detail' && selectedJob && (
        <div className="space-y-6">
          {/* Active Job Hero Bar */}
          <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[#ff5500] text-xs font-bold">{selectedJob.jobCardNumber}</span>
                <span className="text-neutral-500">•</span>
                <span className="text-xs text-neutral-400">Bay: {selectedJob.serviceBay}</span>
                <span className="text-neutral-500">•</span>
                <span className="text-xs text-neutral-400">Check-in: {selectedJob.checkInDate}</span>
              </div>
              <h2 className="text-2xl font-bold text-white">
                {selectedJob.vehicleBrand} {selectedJob.vehicleModel} ({selectedJob.vehicleVariant})
              </h2>
              <p className="text-xs text-neutral-400">
                Owner: <strong className="text-white">{selectedJob.customerName}</strong> • Phone: {selectedJob.customerPhone} • Reg: <strong className="font-mono text-white">{selectedJob.vehicleRegNumber}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => setShowAddWorkModal(true)}
                className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-tech font-bold flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Request Extra Work Approval</span>
              </button>

              <button
                onClick={handleCompleteJob}
                disabled={selectedJob.jobStatus === 'COMPLETED'}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-tech font-bold flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Finalize & Complete Job</span>
              </button>
            </div>
          </div>

          {/* Workflow Stage Transitions */}
          <div className="bg-[#141416] border border-white/10 rounded-2xl p-5 space-y-3">
            <span className="text-xs font-tech text-neutral-400 block">
              Workshop Stage Progression
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {[
                { status: 'VEHICLE_RECEIVED', label: 'Received' },
                { status: 'ASSIGNED', label: 'Assigned' },
                { status: 'DIAGNOSIS', label: 'Diagnosis' },
                { status: 'APPROVAL_PENDING', label: 'Approval Req' },
                { status: 'WORK_IN_PROGRESS', label: 'In Progress' },
                { status: 'QUALITY_CHECK', label: 'Quality Test' },
                { status: 'READY_FOR_DELIVERY', label: 'Ready Delivery' },
                { status: 'COMPLETED', label: 'Completed' }
              ].map((step) => {
                const isCurrent = selectedJob.jobStatus === step.status;
                return (
                  <button
                    key={step.status}
                    onClick={() => handleStatusChange(step.status as JobStatus)}
                    className={`p-2.5 rounded-xl border text-center font-tech text-[11px] transition-all flex flex-col items-center gap-1.5 ${
                      isCurrent
                        ? 'bg-[#ff5500] text-white border-[#ff5500] font-bold'
                        : 'bg-black/30 border-white/5 text-neutral-400 hover:text-white hover:border-white/20'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-current opacity-80" />
                    <span className="leading-tight">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Diagnosis & Labour Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Diagnosis & Notes */}
            <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-base">Technician Diagnostics & Fault Log</h3>
                <span className="text-[11px] font-tech text-[#ff5500]">OBD-II live linked</span>
              </div>

              <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-1 text-xs">
                <span className="text-neutral-400 text-[11px] font-tech">Current Diagnosis Finding</span>
                <p className="text-white font-mono">{selectedJob.technicianDiagnosis || 'Pending evaluation...'}</p>
              </div>

              <div className="space-y-2">
                <label htmlFor="technician-update-technical-diagnosis-not" className="text-[11px] font-tech text-neutral-400 block">
                  Update Technical Diagnosis Note
                </label>
                <textarea id="technician-update-technical-diagnosis-not"
                  rows={3}
                  value={diagText}
                  onChange={(e) => setDiagText(e.target.value)}
                  placeholder="Record observed play in suspension arm, rotor thickness measurement, ECU error code..."
                  className="w-full rounded-xl bg-black/40 border border-white/10 p-3 text-xs text-white focus:outline-none focus:border-white/40"
                />
                <button
                  type="button"
                  onClick={handleSaveDiagnosis}
                  className="px-4 py-2 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors text-xs"
                >
                  Save Diagnosis to Job Card
                </button>
              </div>

              {/* Internal Notes History */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <span className="text-[11px] font-tech text-neutral-400 block">
                  Internal Workshop Audit Notes ({selectedJob.notes?.length || 0})
                </span>
                <div className="space-y-1 max-h-32 overflow-y-auto pr-2 text-[11px] font-mono text-neutral-300">
                  {(selectedJob.notes || []).map((n, i) => (
                    <div key={i} className="p-2 rounded bg-black/20 border border-white/5">
                      {n}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Labour Hours Tracker */}
            <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-base">Labour & Workshop Operations</h3>
                <span className="text-[11px] font-tech text-emerald-400">BILLABLE LABOUR</span>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {(selectedJob.labour || []).map((l) => (
                  <div key={l.id} className="p-3 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs">
                    <div>
                      <strong className="text-white block">{l.description}</strong>
                      <span className="text-neutral-400 text-[11px]">{l.hours} hrs @ ₹{l.ratePerHour}/hr</span>
                    </div>
                    <strong className="font-mono text-white text-sm">₹{l.total.toLocaleString('en-IN')}</strong>
                  </div>
                ))}
              </div>

              <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-3">
                <span className="text-[11px] font-tech text-neutral-300 block">Add Workshop Operation</span>
                <input
                  type="text"
                  value={labourDesc}
                  onChange={(e) => setLabourDesc(e.target.value)}
                  placeholder="e.g. Brake Caliper Ultrasonic Cleaning & Lube"
                  className="w-full rounded-xl bg-black/40 border border-white/10 p-2.5 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="technician-hours" className="text-[11px] text-neutral-400 block mb-1">Hours</label>
                    <input id="technician-hours"
                      type="number"
                      step="0.5"
                      value={labourHours}
                      onChange={(e) => setLabourHours(Number(e.target.value))}
                      className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="technician-rate-hr" className="text-[11px] text-neutral-400 block mb-1">Rate/Hr (₹)</label>
                    <input id="technician-rate-hr"
                      type="number"
                      value={labourRate}
                      onChange={(e) => setLabourRate(Number(e.target.value))}
                      className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-xs text-white font-mono"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddLabour}
                  className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-tech font-bold text-xs"
                >
                  Append Labour Operation
                </button>
              </div>
            </div>
          </div>

          {/* Parts Requisition for this Job */}
          <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <h3 className="font-bold text-white text-base">Allocated Spare Parts</h3>
                <p className="text-xs text-neutral-400">Directly synchronized with {BRAND_INFO.shortName} warehouse inventory</p>
              </div>
              <span className="text-xs font-mono text-[#ff5500]">
                {selectedJob.partsRequired?.length || 0} Parts Attached
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Existing parts */}
              <div className="space-y-2">
                {(selectedJob.partsRequired || []).length === 0 ? (
                  <div className="p-4 rounded-xl bg-black/30 border border-dashed border-white/10 text-center text-xs text-neutral-500">
                    No spare parts billed to this job card yet. Select from inventory below.
                  </div>
                ) : (
                  (selectedJob.partsRequired || []).map((p, i) => (
                    <div key={i} className="p-3.5 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between text-xs">
                      <div>
                        <strong className="text-white block">{p.partName}</strong>
                        <span className="text-neutral-400 text-[11px] font-mono">
                          SKU: {p.partNumber} • Qty: {p.quantity} × ₹{p.unitPrice.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <strong className="text-white font-mono">₹{p.total.toLocaleString('en-IN')}</strong>
                    </div>
                  ))
                )}
              </div>

              {/* Add part form */}
              <div className="p-4 rounded-xl bg-black/30 border border-white/5 space-y-3">
                <span className="text-[11px] font-tech text-neutral-300 block">Attach Warehouse Part</span>
                <select
                  value={selectedPartId}
                  onChange={(e) => setSelectedPartId(e.target.value)}
                  className="w-full rounded-xl bg-black/50 border border-white/10 p-2.5 text-xs text-white"
                >
                  <option value="">-- Select Inventory Part --</option>
                  {inventory.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} ({inv.partNumber}) - ₹{inv.sellingPrice} [Stock: {inv.stockQuantity}]
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-3">
                  <div className="w-1/3">
                    <label htmlFor="technician-quantity" className="text-[11px] text-neutral-400 block mb-1">Quantity</label>
                    <input id="technician-quantity"
                      type="number"
                      min={1}
                      value={partQty}
                      onChange={(e) => setPartQty(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-xl bg-black/50 border border-white/10 p-2 text-xs text-white font-mono"
                    />
                  </div>
                  <div className="w-2/3 pt-4">
                    <button
                      type="button"
                      onClick={handleAddPartToJob}
                      className="w-full py-2.5 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors text-xs flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Issue Part to Bay</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Additional Work Discovered / Customer Approvals */}
          <div className="bg-[#141416] border border-amber-500/30 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-white text-base">Additional Work Discovered & Customer Approvals</h3>
              </div>
              <button
                onClick={() => setShowAddWorkModal(true)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-tech font-bold"
              >
                + Add Discovered Fault
              </button>
            </div>

            {(selectedJob.additionalWork || []).length === 0 ? (
              <p className="text-xs text-neutral-400">No unexpected faults reported on this vehicle.</p>
            ) : (
              <div className="space-y-3">
                {(selectedJob.additionalWork || []).map((work) => (
                  <div key={work.id} className="p-4 rounded-xl bg-black/40 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1">
                      <strong className="text-white text-sm block">{work.description}</strong>
                      <div className="text-neutral-400 text-[11px] flex gap-3">
                        <span>Parts: ₹{work.partsCost.toLocaleString('en-IN')}</span>
                        <span>Labour: ₹{work.labourCost.toLocaleString('en-IN')}</span>
                        <span>GST: ₹{work.gst.toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <strong className="text-base font-mono text-white">
                        ₹{work.total.toLocaleString('en-IN')}
                      </strong>
                      <span
                        className={`px-2.5 py-1 rounded text-[11px] font-tech font-bold ${
                          work.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : work.status === 'rejected'
                            ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse'
                        }`}
                      >
                        {work.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Photo Attachments */}
          <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 space-y-4">
            <h3 className="font-bold text-white text-base">Repair Documentation & Photos</h3>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={photoUrlInput}
                onChange={(e) => setPhotoUrlInput(e.target.value)}
                placeholder="Enter image URL or inspect photo link..."
                className="flex-1 rounded-xl bg-black/40 border border-white/10 p-2.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAddPhoto}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-tech font-bold text-xs flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                <span>Attach Photo</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(selectedJob.photos && selectedJob.photos.length > 0 ? selectedJob.photos : [
                'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=400&q=80',
                'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=400&q=80'
              ]).map((photo, i) => (
                <div key={i} className="relative rounded-xl overflow-hidden border border-white/10 aspect-video">
                  <img src={photo} alt="Inspection proof" className="w-full h-full object-cover" />
                  <span className="absolute bottom-1 right-1 bg-black/70 px-1.5 py-0.5 rounded text-[11px] text-neutral-300 font-mono">
                    Bay Photo #{i + 1}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DIGITAL VEHICLE INSPECTION (DVI) */}
      {activeTab === 'inspection' && (
        <div className="space-y-6">
          <div className="bg-[#141416] border border-white/10 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-tech font-bold text-[#ff5500]">
                  Standard 13-Point DVI Protocol
                </span>
                <span className="text-neutral-500">•</span>
                <span className="text-xs text-neutral-300">
                  Target: {selectedJob?.vehicleBrand} {selectedJob?.vehicleModel} ({selectedJob?.vehicleRegNumber})
                </span>
              </div>
              <h2 className="text-2xl font-bold text-white mt-1">
                Vehicle Health Score: <span className="font-mono text-[#ff5500]">{healthScore}%</span>
              </h2>
              <p className="text-xs text-neutral-400">
                Calibrated diagnostics checklist delivered straight to customer portal.
              </p>
            </div>

            <button
              onClick={handleSaveDvi}
              className="px-6 py-3 rounded-full bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-semibold transition-colors text-xs flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>{dviSaved ? 'Report Dispatched to Customer!' : 'Dispatch Customer Health Report'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dviCategories.map((cat, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-[#141416] border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-white text-xs font-medium">{cat.name}</strong>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const copy = [...dviCategories];
                        copy[idx].status = 'pass';
                        setDviCategories(copy);
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-tech ${
                        cat.status === 'pass'
                          ? 'bg-emerald-500 text-black font-bold'
                          : 'bg-white/5 text-neutral-400 hover:bg-white/10'
                      }`}
                    >
                      Good
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy = [...dviCategories];
                        copy[idx].status = 'attention';
                        setDviCategories(copy);
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-tech ${
                        cat.status === 'attention'
                          ? 'bg-amber-500 text-black font-bold'
                          : 'bg-white/5 text-neutral-400 hover:bg-white/10'
                      }`}
                    >
                      Attention
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy = [...dviCategories];
                        copy[idx].status = 'urgent';
                        setDviCategories(copy);
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-tech ${
                        cat.status === 'urgent'
                          ? 'bg-red-500 text-white font-bold'
                          : 'bg-white/5 text-neutral-400 hover:bg-white/10'
                      }`}
                    >
                      Urgent
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={cat.note}
                  onChange={(e) => {
                    const copy = [...dviCategories];
                    copy[idx].note = e.target.value;
                    setDviCategories(copy);
                  }}
                  className="w-full rounded-lg bg-black/40 border border-white/10 p-2 text-[11px] text-neutral-300 focus:outline-none focus:border-white/40 font-mono"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: WORKSHOP PARTS INVENTORY */}
      {activeTab === 'parts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Workshop Parts Requisition Catalog</h2>
            <span className="text-xs text-neutral-400">Direct warehouse reserve & issue</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {inventory.map((item) => (
              <div key={item.id} className="p-4 rounded-xl bg-[#141416] border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-[#ff5500]">{item.partNumber}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                      item.stockQuantity <= item.minStock
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    Stock: {item.stockQuantity}
                  </span>
                </div>
                <h4 className="text-white font-bold text-sm">{item.name}</h4>
                <p className="text-[11px] text-neutral-400">Category: {item.category}</p>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="font-mono text-white">₹{item.sellingPrice.toLocaleString('en-IN')}</span>
                  <span className="text-neutral-500 text-[11px]">Bin: {item.location}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
      {showAddWorkModal && selectedJob && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div ref={addWorkDialogRef} role="dialog" aria-modal="true" aria-labelledby="addWork-dialog-title" tabIndex={-1} className="bg-[#141416] border border-amber-500/40 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <h3 id="addWork-dialog-title" className="font-bold text-lg text-white">Request Customer Approval</h3>
              </div>
              <button aria-label="Close" onClick={() => setShowAddWorkModal(false)} className="text-neutral-400 hover:text-white">
                ✕
              </button>
            </div>

            <form onSubmit={handleRequestAdditionalWork} className="space-y-4 text-xs">
              <div>
                <label htmlFor="technician-discovered-defect-work" className="block font-tech text-neutral-400 mb-1">Discovered Defect / Work</label>
                <textarea id="technician-discovered-defect-work"
                  rows={2}
                  required
                  value={addWorkDesc}
                  onChange={(e) => setAddWorkDesc(e.target.value)}
                  placeholder="e.g. Front Right Lower Control Arm Bushing ruptured during test"
                  className="w-full rounded-xl bg-black/40 border border-white/10 p-2.5 text-white focus:outline-none focus:border-white/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="technician-spare-parts-cost" className="block font-tech text-neutral-400 mb-1">Spare Parts Cost (₹)</label>
                  <input id="technician-spare-parts-cost"
                    type="number"
                    value={addWorkPartsCost}
                    onChange={(e) => setAddWorkPartsCost(Number(e.target.value))}
                    className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="technician-labour-charge" className="block font-tech text-neutral-400 mb-1">Labour Charge (₹)</label>
                  <input id="technician-labour-charge"
                    type="number"
                    value={addWorkLabourCost}
                    onChange={(e) => setAddWorkLabourCost(Number(e.target.value))}
                    className="w-full rounded-xl bg-black/40 border border-white/10 p-2 text-white font-mono"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1">
                <div className="flex justify-between text-neutral-400">
                  <span>Subtotal:</span>
                  <span className="font-mono">₹{(Number(addWorkPartsCost) + Number(addWorkLabourCost)).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-neutral-400">
                  <span>GST (18%):</span>
                  <span className="font-mono">₹{Math.round((Number(addWorkPartsCost) + Number(addWorkLabourCost)) * 0.18).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-white font-bold pt-1 border-t border-white/10">
                  <span>Customer Estimate:</span>
                  <span className="font-mono text-amber-400">
                    ₹{Math.round((Number(addWorkPartsCost) + Number(addWorkLabourCost)) * 1.18).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddWorkModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-neutral-300 font-tech"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-tech font-bold flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Transmit Quote to Customer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
