import { Camera } from 'lucide-react';
import { type TechnicianDashboardModel } from './useTechnicianDashboard';
import { JobCard } from '../../types';

/** Photo attachments. */
export const TechnicianJobPhotos = ({ m, job: selectedJob }: { m: TechnicianDashboardModel; job: JobCard }) => {
  const { photoUrlInput, setPhotoUrlInput, handleAddPhoto } = m;
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 sm:p-6 space-y-4">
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
  );
};
