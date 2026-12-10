import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  calendarDay,
  clinicClock,
  zonedMidnight,
} from '../../common/utils/clinic-day';
import { AppointmentStatus } from '../../enums/appointment-status.enum';
import { UserRole } from '../../enums/user-role.enum';
import { Appointment } from '../appointments/schemas/appointment.schema';
import { User } from '../users/schemas/user.schema';
import { Order } from './content.schemas';

@Injectable()
export class ContentAnalytics {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Appointment.name)
    private readonly appointments: Model<Appointment>,
  ) {}

  async summary() {
    const date = clinicClock().date,
      today = zonedMidnight(date),
      yesterday = zonedMidnight(calendarDay(date, -1));
    const active = { deletedAt: { $exists: false } };
    const revenue = async (since?: Date, until?: Date) => {
      const rows = await this.orders.aggregate<{ total: number }>([
        {
          $match: {
            ...active,
            paymentStatus: 'paid',
            ...(since
              ? { createdAt: { $gte: since, ...(until ? { $lt: until } : {}) } }
              : {}),
          },
        },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]);
      return rows[0]?.total ?? 0;
    };
    const [
      orders,
      ordersToday,
      ordersYesterday,
      paid,
      paidToday,
      paidYesterday,
      patients,
      newPatients,
      previousPatients,
      bookings,
      bookingsToday,
      pending,
      orderGroups,
    ] = await Promise.all([
      this.orders.countDocuments(active),
      this.orders.countDocuments({ ...active, createdAt: { $gte: today } }),
      this.orders.countDocuments({
        ...active,
        createdAt: { $gte: yesterday, $lt: today },
      }),
      revenue(),
      revenue(today),
      revenue(yesterday, today),
      this.users.countDocuments({ ...active, role: UserRole.CUSTOMER }),
      this.users.countDocuments({
        ...active,
        role: UserRole.CUSTOMER,
        createdAt: { $gte: today },
      }),
      this.users.countDocuments({
        ...active,
        role: UserRole.CUSTOMER,
        createdAt: { $gte: yesterday, $lt: today },
      }),
      this.appointments.countDocuments({}),
      this.appointments.countDocuments({ date: new Date(date) }),
      this.appointments.countDocuments({ status: AppointmentStatus.PENDING }),
      this.orders.aggregate<{ _id: string; count: number }>([
        { $match: active },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);
    const growth = (current: number, previous: number) =>
      previous > 0
        ? Math.round(((current - previous) / previous) * 10000) / 100
        : null;
    const count = (status: string) =>
      orderGroups.find((row) => row._id === status)?.count ?? 0;
    return {
      orderStatuses: {
        pending: count('pending'),
        confirmed: count('confirmed'),
        completed: count('completed'),
        cancelled: count('cancelled'),
      },
      orders: {
        total: orders,
        today: ordersToday,
        growth: growth(ordersToday, ordersYesterday),
      },
      revenue: {
        total: paid,
        today: paidToday,
        growth: growth(paidToday, paidYesterday),
      },
      patients: {
        total: patients,
        new: newPatients,
        growth: growth(newPatients, previousPatients),
      },
      bookings: { total: bookings, today: bookingsToday, pending },
    };
  }

  async series() {
    const firstDate = calendarDay(clinicClock().date, -6),
      start = zonedMidnight(firstDate);
    const zone = process.env.BOOKING_TIME_ZONE || 'Asia/Ho_Chi_Minh';
    const [orders, patients] = await Promise.all([
      this.orders.aggregate<{ _id: string; orders: number; revenue: number }>([
        {
          $match: { deletedAt: { $exists: false }, createdAt: { $gte: start } },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$createdAt',
                timezone: zone,
              },
            },
            orders: { $sum: 1 },
            revenue: {
              $sum: {
                $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalAmount', 0],
              },
            },
          },
        },
      ]),
      this.users.aggregate<{ _id: string; patients: number }>([
        {
          $match: {
            deletedAt: { $exists: false },
            role: UserRole.CUSTOMER,
            createdAt: { $gte: start },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$createdAt',
                timezone: zone,
              },
            },
            patients: { $sum: 1 },
          },
        },
      ]),
    ]);
    return Array.from({ length: 7 }, (_, index) => {
      const date = calendarDay(firstDate, index);
      const order = orders.find((row) => row._id === date);
      return {
        date,
        orders: order?.orders ?? 0,
        revenue: order?.revenue ?? 0,
        patients: patients.find((row) => row._id === date)?.patients ?? 0,
      };
    });
  }
}
