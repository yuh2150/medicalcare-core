import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  AssistantDraft,
  AssistantFacility,
  AssistantHealthRecord,
  AssistantReminder,
  AssistantSpecialtyRoute,
} from './assistant.schemas';
import {
  FacilityDto,
  HealthRecordDto,
  ReviewDecisionDto,
  SpecialtyRoutingDto,
  SymptomsDto,
} from './assistant.dto';
import { Order } from '../content/content.schemas';
import { User } from '../users/schemas/user.schema';
import { UserRole } from '../../enums/user-role.enum';
import { UserStatus } from '../../enums/user-status.enum';
import { referenceFilter } from '../../common/utils/reference-filter';

@Injectable()
export class AssistantRepository {
  constructor(
    @InjectModel(AssistantHealthRecord.name)
    private readonly records: Model<AssistantHealthRecord>,
    @InjectModel(AssistantFacility.name)
    private readonly facilities: Model<AssistantFacility>,
    @InjectModel(AssistantReminder.name)
    private readonly reminders: Model<AssistantReminder>,
    @InjectModel(AssistantDraft.name)
    private readonly drafts: Model<AssistantDraft>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(AssistantSpecialtyRoute.name)
    private readonly routes: Model<AssistantSpecialtyRoute>,
  ) {}
  record(patientId: string) {
    return this.records.findOne({ patientId }).lean().exec();
  }
  doctors() {
    return this.users
      .find({
        role: UserRole.DOCTOR,
        status: UserStatus.ACTIVE,
        deletedAt: null,
      })
      .select('_id name')
      .limit(100)
      .lean()
      .exec();
  }
  ownDrafts(authorId: string) {
    return this.drafts
      .find({ authorId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();
  }
  ownOrders(patientId: string) {
    return this.orders
      .find({ patientId: referenceFilter(patientId), deletedAt: null })
      .select('_id type totalAmount paymentStatus')
      .limit(50)
      .lean()
      .exec();
  }
  async patients(actorId: string, admin: boolean) {
    const records = await this.records
      .find(admin ? {} : { careTeamIds: actorId })
      .select('patientId')
      .limit(100)
      .lean()
      .exec();
    return this.users
      .find({
        _id: { $in: records.map((record) => record.patientId) },
        deletedAt: null,
      })
      .select('_id name')
      .lean()
      .exec();
  }
  async validDoctors(ids: string[]) {
    return (
      (await this.users
        .countDocuments({
          _id: { $in: ids },
          role: UserRole.DOCTOR,
          status: UserStatus.ACTIVE,
          deletedAt: null,
        })
        .exec()) === new Set(ids).size
    );
  }
  draft(id: string) {
    return this.drafts.findById(id).lean().exec();
  }
  createFacility(dto: FacilityDto) {
    return this.facilities.create(dto);
  }
  specialtyRoutes() {
    return this.routes.find({ active: true }).limit(500).lean().exec();
  }
  saveSpecialtyRoute(dto: SpecialtyRoutingDto, approvedBy: string) {
    return this.routes
      .findOneAndUpdate(
        {
          phrase: dto.phrase.trim().toLowerCase(),
          specialtyId: dto.specialtyId,
        },
        {
          $set: { ...dto, phrase: dto.phrase.trim().toLowerCase(), approvedBy },
        },
        { upsert: true, returnDocument: 'after', runValidators: true },
      )
      .lean()
      .exec();
  }
  updateFacility(id: string, dto: FacilityDto) {
    return this.facilities
      .findByIdAndUpdate(
        id,
        { $set: dto },
        { returnDocument: 'after', runValidators: true },
      )
      .lean()
      .exec();
  }
  saveRecord(
    patientId: string,
    dto: HealthRecordDto | { symptoms: SymptomsDto },
  ) {
    return this.records
      .findOneAndUpdate(
        { patientId },
        { $set: { ...dto, source: 'patient_reported_unverified' } },
        { upsert: true, returnDocument: 'after', runValidators: true },
      )
      .lean()
      .exec();
  }
  searchFacilities(query?: string, specialtyId?: string) {
    const escaped = (query ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.facilities
      .find({
        active: true,
        ...(escaped
          ? {
              $or: [
                { name: { $regex: escaped, $options: 'i' } },
                { address: { $regex: escaped, $options: 'i' } },
              ],
            }
          : {}),
        ...(specialtyId ? { specialtyIds: specialtyId } : {}),
      })
      .limit(30)
      .lean()
      .exec();
  }
  payment(orderId: string, patientId: string) {
    return this.orders
      .findOne({
        _id: orderId,
        patientId: referenceFilter(patientId),
        deletedAt: null,
      })
      .select('paymentStatus totalAmount paymentMethod')
      .lean()
      .exec();
  }
  saveReminder(
    patientId: string,
    appointmentId: string,
    remindAt: Date,
    appointmentStart: Date,
  ) {
    return this.reminders
      .findOneAndUpdate(
        { patientId, appointmentId },
        { $set: { remindAt, appointmentStart } },
        { returnDocument: 'after', upsert: true, runValidators: true },
      )
      .lean()
      .exec();
  }
  dueReminders(patientId: string) {
    return this.reminders
      .find({ patientId, remindAt: { $lte: new Date() } })
      .sort({ remindAt: -1 })
      .limit(30)
      .lean()
      .exec();
  }
  createDraft(
    patientId: string,
    authorId: string,
    kind: string,
    content: string,
  ) {
    return this.drafts.create({ patientId, authorId, kind, content });
  }
  requestReview(draftId: string, authorId: string, reviewerId: string) {
    return this.drafts
      .findOneAndUpdate(
        { _id: draftId, authorId, status: 'draft' },
        { $set: { status: 'pending_review', reviewerId } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
  }
  reviewQueue(reviewerId: string) {
    return this.drafts
      .find({ status: 'pending_review', reviewerId })
      .limit(30)
      .lean()
      .exec();
  }
  decideReview(draftId: string, reviewerId: string, dto: ReviewDecisionDto) {
    return this.drafts
      .findOneAndUpdate(
        {
          _id: draftId,
          status: 'pending_review',
          reviewerId,
          authorId: { $ne: reviewerId },
        },
        { $set: { status: dto.decision, reviewNote: dto.note } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
  }
}
