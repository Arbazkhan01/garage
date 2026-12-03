import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { JobCard, JobStatus, InventoryPart } from '../../types';
import { JobCardService } from '../../services/jobCardService';
import { InventoryService } from '../../services/inventoryService';
import { BookingService } from '../../services/bookingService';
import { DataStore } from '../../services/dataStore';
import { reportError } from '../../services/apiClient';
import { AuthService } from '../../services/authService';
import { useDialogA11y } from '../a11y';



/** State, data loading and handlers for TechnicianDashboard. Panels receive the returned model. */
export function useTechnicianDashboard() {
  const navigate = useNavigate();
  const { jobId } = useParams<{ jobId?: string }>();
  const techUser = AuthService.getCurrentUser();

  const [activeTab, setActiveTab] = useState<'jobs' | 'job-detail' | 'inspection' | 'parts' | 'bay' | 'performance'>('jobs');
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


  return {
    navigate,
    jobId,
    techUser,
    activeTab,
    setActiveTab,
    jobCards,
    setJobCards,
    selectedJob,
    setSelectedJob,
    inventory,
    setInventory,
    diagText,
    setDiagText,
    labourDesc,
    setLabourDesc,
    labourHours,
    setLabourHours,
    labourRate,
    setLabourRate,
    selectedPartId,
    setSelectedPartId,
    partQty,
    setPartQty,
    showAddWorkModal,
    setShowAddWorkModal,
    addWorkDialogRef,
    addWorkDesc,
    setAddWorkDesc,
    addWorkPartsCost,
    setAddWorkPartsCost,
    addWorkLabourCost,
    setAddWorkLabourCost,
    photoUrlInput,
    setPhotoUrlInput,
    dviCategories,
    setDviCategories,
    dviSaved,
    setDviSaved,
    loadData,
    handleSelectJob,
    handleStatusChange,
    handleSaveDiagnosis,
    handleAddLabour,
    handleAddPartToJob,
    handleRequestAdditionalWork,
    handleAddPhoto,
    handleCompleteJob,
    DVI_GROUPS,
    handleSaveDvi,
    healthScore,
  };
}

export type TechnicianDashboardModel = ReturnType<typeof useTechnicianDashboard>;
