import { DriverTask, PickupDropStatus } from '../types';
import { Api } from './apiClient';

/** The driver's own trips (/api/driver). Not cached in DataStore: the driver portal loads and polls it. */
export class DriverService {
  public static getTasks(): Promise<DriverTask[]> {
    return Api.get<DriverTask[]>('/api/driver/tasks');
  }

  /** Money taken at the drop; it waits in the office's payment queue until they confirm it. */
  /** requestId: one per collect form, so a retry (lost reply, second tap) is recorded once. */
  public static collect(taskId: string, method: 'Cash' | 'UPI', amount: number, reference?: string, requestId?: string): Promise<DriverTask> {
    return Api.post<DriverTask>(`/api/driver/tasks/${taskId}/collect`, { method, amount, reference: reference || undefined, requestId });
  }

  /** Ask the owner to let the car go with money still owed; the task's dueApproval then shows the decision. */
  public static requestCredit(taskId: string, reason: string, promiseDate: string): Promise<DriverTask> {
    return Api.post<DriverTask>(`/api/driver/tasks/${taskId}/due-approval`, { reason, promiseDate });
  }

  public static advance(taskId: string, status: PickupDropStatus, note?: string): Promise<DriverTask> {
    return Api.post<DriverTask>(`/api/driver/tasks/${taskId}/advance`, { status, note: note || undefined });
  }
}

/** Button text for the step the driver records next. */
export const STEP_ACTION: Partial<Record<PickupDropStatus, string>> = {
  DRIVER_EN_ROUTE: "I'm on my way",
  VEHICLE_PICKED_UP: 'Car picked up',
  AT_WORKSHOP: 'Dropped at workshop',
  DELIVERED: 'Delivered to customer',
};

/** Plain-language status for the trip card. */
export const STATUS_TEXT: Record<PickupDropStatus, string> = {
  REQUESTED: 'Waiting for a driver',
  DRIVER_ASSIGNED: 'Assigned to you',
  DRIVER_EN_ROUTE: 'On the way to pick up',
  VEHICLE_PICKED_UP: 'Car with you, heading to workshop',
  AT_WORKSHOP: 'At the workshop (being serviced)',
  READY_FOR_DROP: 'Ready: take it back to the customer',
  DELIVERED: 'Delivered',
};

/** The address that matters right now: pickup until the car reaches the workshop, then the drop address. */
export function currentStop(task: DriverTask): { label: string; address: string } {
  const dropLeg = task.status === 'READY_FOR_DROP' || task.status === 'DELIVERED';
  return dropLeg
    ? { label: 'Drop at', address: task.dropAddress || task.pickupAddress }
    : { label: 'Pick up from', address: task.pickupAddress };
}

export const mapsUrl = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
