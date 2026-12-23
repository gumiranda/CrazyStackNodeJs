export type AppointmentData = {
  _id?: string;
  createdById: string;
  name: string;
  active?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  requestId?: string;
  message?: string;
  service?: string;
  ownerId?: string;
  clientId?: string;
  professionalId?: string;
  serviceId?: string;
  serviceIds?: string[];
  status?: number;
  createdForId?: string;
  read?: boolean;
  cancelled?: boolean;
  push?: boolean;
  email?: boolean;
  initDate?: Date;
  endDate?: Date;
  /** `endDate` plus the time to clean and prepare. Until then nobody else is booked. */
  busyUntil?: Date;
  cancelledAt?: Date | null;
  cancelledById?: string;
  serviceName?: string;
  professionalName?: string;
  clientName?: string;
  ownerName?: string;
};

export type AppointmentPaginated = {
  appointments: AppointmentData[];
  total: number;
};

export class AppointmentEntity {
  createdById: string;
  name: string;
  active?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  requestId?: string;
  message?: string;
  service?: string;
  ownerId?: string;
  clientId?: string;
  professionalId?: string;
  serviceId?: string;
  serviceIds?: string[];
  status?: number;
  createdForId?: string;
  read?: boolean;
  cancelled?: boolean;
  push?: boolean;
  email?: boolean;
  initDate?: Date;
  endDate?: Date;
  /** `endDate` plus the time to clean and prepare. Until then nobody else is booked. */
  busyUntil?: Date;
  cancelledAt?: Date | null;
  cancelledById?: string;
  serviceName?: string;
  professionalName?: string;
  clientName?: string;
  ownerName?: string;
  constructor(data: AppointmentData) {
    this.createdById = data.createdById;
    this.name = data.name;
    this.active = false;
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.requestId = data.requestId;
    this.message = data.message;
    this.serviceId = data.serviceId;
    this.serviceIds = data.serviceIds;
    this.ownerId = data.ownerId;
    this.clientId = data.clientId;
    this.professionalId = data.professionalId;
    this.status = data.status;
    this.createdForId = data.createdForId;
    this.read = data.read;
    this.cancelled = false;
    this.push = data.push;
    this.email = data.email;
    this.initDate = data.initDate;
    this.endDate = data.endDate;
    this.busyUntil = data.busyUntil;
    this.cancelledAt = data.cancelledAt;
    this.cancelledById = data.cancelledById;
    this.serviceName = data.serviceName;
    this.professionalName = data.professionalName;
    this.clientName = data.clientName;
    this.ownerName = data.ownerName;
  }
}
export type OwnerAppointmentInfo = {
  hourEnd1: any;
  hourLunchEnd1?: any;
  hourLunchStart1?: any;
  hourStart1: any;
  hourEnd2?: any;
  hourEnd3?: any;
  hourLunchEnd2?: any;
  hourLunchEnd3?: any;
  hourLunchStart2?: any;
  hourLunchStart3?: any;
  hourStart2?: any;
  hourStart3?: any;
  days1: any;
  days2?: any;
  days3?: any;
};
/** When the professional is busy, in order. */
export type AvailableTimesModelRepository = {
  data: Array<any>;
};
export type QueryAvailableTimesRepository = {
  professionalId: string | undefined;
  endDay: string | undefined;
  initDay: string | undefined;
  ignoredRequestId?: string;
};
export type QueryAvailableTimes = {
  professionalId: string | null;
  date?: string | null;
  serviceId: string | null;
  /** The other services of the same booking, when there is more than one. */
  serviceIds?: string[] | null;
  ownerId: string | null;
  /** The request being rescheduled: its own appointment does not block the new time. */
  ignoredRequestId?: string;
};
export type QueryVerifyAvailableTimes = QueryAvailableTimes & {
  initDate: Date | string | null;
  endDate: Date | string | null;
};
