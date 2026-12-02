import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Car, Clock } from 'lucide-react';
import { AuthService } from '../services/authService';
import { BookingService } from '../services/bookingService';
import { DataStore } from '../services/dataStore';
import { ServiceStateMachine } from '../services/serviceStateMachine';
import { Booking } from '../types';

/** /track: enter a booking ID, or (when signed in) pick one of your bookings. */
export const TrackBookingPage: React.FC = () => {
  const navigate = useNavigate();
  const [bookingId, setBookingId] = useState('');
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState<Booking[]>(BookingService.getAllBookings());
  const user = AuthService.getCurrentUser();

  useEffect(() => {
    setBookings(BookingService.getAllBookings());
    return DataStore.subscribe(() => setBookings(BookingService.getAllBookings()));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = bookingId.trim().toUpperCase();
    if (!/^TORQX-\d{4}-\d{3,6}$/.test(id)) {
      setError('Booking IDs look like TORQX-2026-00482. You can find yours in the confirmation message.');
      return;
    }
    setError('');
    navigate(`/service/${id}`);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <div className="text-center space-y-2">
        <span className="inline-block text-[11px] font-tech font-bold uppercase tracking-widest text-[#ff5500] px-3 py-1 rounded bg-[#ff5500]/10 border border-[#ff5500]/25">
          Live Service Tracker
        </span>
        <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-white">Track Your Car</h1>
        <p className="text-sm text-neutral-400">
          Enter your booking ID to see where your vehicle is in the workshop, the inspection report and your quotation.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-[#12161f] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
        <label htmlFor="track-id" className="block text-xs font-tech uppercase tracking-wider text-neutral-300">
          Booking ID
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="track-id"
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              placeholder="TORQX-2026-00482"
              autoComplete="off"
              className="w-full bg-[#0d1017] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-white font-mono focus:border-[#ff5500] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#ff5500] hover:bg-[#ff6a1a] text-white font-tech font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
          >
            <span>Track</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
      </form>

      {user ? (
        <div className="space-y-3">
          <h2 className="text-sm font-tech font-bold uppercase tracking-wider text-white">
            {user.role === 'customer' ? 'Your bookings' : 'Recent bookings'}
          </h2>
          {bookings.length === 0 ? (
            <div className="bg-[#12161f] border border-white/10 rounded-2xl p-6 text-center space-y-3">
              <Car className="w-8 h-8 text-neutral-600 mx-auto" />
              <p className="text-sm text-neutral-400">You have no bookings yet.</p>
              <Link to="/book-service" className="inline-block text-xs font-tech font-bold uppercase text-[#ff5500] hover:underline">
                Book your first service
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {bookings.slice(0, 8).map((b) => (
                <li key={b.id}>
                  <Link
                    to={`/service/${b.id}`}
                    className="flex items-center justify-between gap-3 bg-[#12161f] hover:bg-[#161b26] border border-white/10 rounded-xl p-4 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="block text-xs font-mono text-[#ff5500]">{b.id}</span>
                      <span className="block text-sm font-bold text-white truncate">
                        {b.vehicleBrand} {b.vehicleModel} · {b.serviceName}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-neutral-400 mt-0.5">
                        <Clock className="w-3 h-3" /> {b.serviceDate}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] font-tech uppercase px-2.5 py-1 rounded-full bg-white/10 text-neutral-200">
                      {ServiceStateMachine.getStatusLabel(b.status)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-center text-xs text-neutral-400">
          Have an account?{' '}
          <Link to="/login" className="text-[#ff5500] font-bold hover:underline">
            Sign in
          </Link>{' '}
          to see all your bookings here.
        </p>
      )}
    </div>
  );
};
