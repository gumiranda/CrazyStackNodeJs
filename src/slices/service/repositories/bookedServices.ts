import { ServiceData } from "@/slices/service/entities";
import { LoadServiceRepository } from "./contracts";

type Booking = { serviceId?: string | null; serviceIds?: string[] | null };

/**
 * A booking may have several services, done one after the other by the same professional.
 * `serviceId` is always one of them; old bookings have only it.
 */
export const bookedServiceIds = ({ serviceId, serviceIds }: Booking): string[] => [
  ...new Set([serviceId, ...(serviceIds ?? [])].filter(Boolean).map(String)),
];

/** Null when any of the services does not exist or has no duration. */
export const loadBookedServices = async (
  serviceRepository: LoadServiceRepository,
  booking: Booking
): Promise<ServiceData[] | null> => {
  const services = await Promise.all(
    bookedServiceIds(booking).map((_id) =>
      serviceRepository.loadService({ fields: { _id }, options: {} })
    )
  );
  return services.length > 0 && services.every((service) => Number(service?.duration) > 0)
    ? (services as ServiceData[])
    : null;
};

/** Minutes of work, and minutes that the professional needs before the next client. */
export const bookedTime = (services: ServiceData[]) => ({
  duration: services.reduce((total, { duration }) => total + Number(duration), 0),
  interval: Math.max(
    0,
    ...services.map(({ intervalMinutes }) => Number(intervalMinutes ?? 0))
  ),
});
