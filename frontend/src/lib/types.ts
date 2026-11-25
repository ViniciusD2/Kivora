export type Status = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'

export interface Membership { id: string; slug: string; name: string; logoUrl?: string; role: 'owner' | 'admin' | 'staff' }
export interface Me { userId: string; email?: string; establishments: Membership[] }

export interface Establishment {
  id: string; slug: string; name: string; category: string; description?: string; address?: string
  phone?: string; email?: string; logoUrl?: string; coverUrl?: string; timezone: string
}
export interface EstablishmentInput {
  name: string; slug?: string; category: string; description?: string; address?: string
  phone?: string; email?: string; logoUrl?: string; coverUrl?: string
}
export interface Hours { weekday: number; open: boolean; openTime?: string | null; closeTime?: string | null; breakStart?: string | null; breakEnd?: string | null }
export interface Block { id: string; professionalId?: string; startsAt: string; endsAt: string; reason?: string }

export interface Service { id: string; name: string; description?: string; priceCents: number; durationMinutes: number; imageUrl?: string; active: boolean }
export interface ServiceInput { name: string; description?: string; priceCents: number; durationMinutes: number; imageUrl?: string; active?: boolean }
export interface Professional { id: string; name: string; specialty?: string; phone?: string; email?: string; photoUrl?: string; active: boolean; serviceIds: string[] }
export interface ProfessionalInput { name: string; specialty?: string; phone?: string; email?: string; photoUrl?: string; active?: boolean; serviceIds: string[] }

export interface Customer { id: string; fullName: string; phone: string; email?: string; notes?: string; lastAppointmentAt?: string; appointmentCount: number }
export interface HistoryItem { appointmentId: string; startsAt: string; status: Status; serviceName: string; professionalName: string; priceCents: number }
export interface CustomerDetail { customer: Customer; history: HistoryItem[] }
export interface CustomerInput { fullName: string; phone: string; email?: string; notes?: string }

export interface Appointment {
  id: string; startsAt: string; endsAt: string; status: Status; priceCents: number; notes?: string; source: string
  customerId: string; customerName: string; customerPhone: string
  serviceId: string; serviceName: string; professionalId: string; professionalName: string
}
export interface Slot { startsAt: string; time: string; professionalIds: string[] }
export interface DayCount { day: string; total: number }
export interface Dashboard {
  todayCount: number; activeCustomers: number; occupancyPercent: number
  upcoming: Appointment[]; week: DayCount[]; last30Days: DayCount[]
}

export interface PublicService { id: string; name: string; description?: string; priceCents: number; durationMinutes: number; imageUrl?: string }
export interface PublicProfessional { id: string; name: string; specialty?: string; photoUrl?: string; serviceIds: string[] }
export interface PublicEstablishment {
  slug: string; name: string; category: string; description?: string; address?: string; phone?: string
  logoUrl?: string; coverUrl?: string; timezone: string; services: PublicService[]; professionals: PublicProfessional[]
}
export interface PublicBooking {
  token: string; establishmentName: string; establishmentSlug: string; serviceName: string; professionalName: string
  startsAt: string; endsAt: string; priceCents: number; status: Status
}
