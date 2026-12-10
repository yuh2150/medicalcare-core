import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const BOOKING_TOOLS = [
  'search_doctors',
  'search_facilities',
  'check_availability',
  'recommend_specialty',
  'book_appointment',
  'get_appointment',
  'reschedule_appointment',
  'cancel_appointment',
  'appointment_reminder',
  'check_payment_status',
] as const;
export const HEALTH_TOOLS = [
  'collect_symptoms',
  'check_red_flags',
  'triage_patient',
  'calculate_bmi',
  'get_vital_signs',
  'get_medical_history',
  'check_allergies',
  'recommend_health_screening',
] as const;
export const CLINICAL_TOOLS = [
  'medical_rag_search',
  'verify_medical_claim',
  'query_knowledge_graph',
  'search_clinical_guidelines',
  'summarize_clinical_case',
  'suggest_differential_diagnosis',
  'draft_clinical_note',
  'request_human_review',
] as const;
export const ALL_TOOLS = [...BOOKING_TOOLS, ...HEALTH_TOOLS, ...CLINICAL_TOOLS];
export type AssistantTool = (typeof ALL_TOOLS)[number];

export class SymptomsDto {
  @IsString() @MaxLength(2000) description: string;
  @IsOptional() @IsString() @MaxLength(200) onset?: string;
  @IsOptional() @IsInt() @Min(0) @Max(10) severity?: number;
  @IsOptional() @IsBoolean() worsening?: boolean;
  // Undefined means unanswered, never a negative finding.
  @IsOptional() @IsBoolean() severeBreathingDifficulty?: boolean;
  @IsOptional() @IsBoolean() chestPain?: boolean;
  @IsOptional() @IsBoolean() strokeSigns?: boolean;
  @IsOptional() @IsBoolean() unconscious?: boolean;
  @IsOptional() @IsBoolean() severeBleeding?: boolean;
}

export class VitalsDto {
  @IsDateString() measuredAt: string;
  @IsOptional() @IsNumber() @Min(25) @Max(45) temperatureC?: number;
  @IsOptional() @IsNumber() @Min(1) @Max(100) oxygenSaturation?: number;
  @IsOptional() @IsNumber() @Min(10) @Max(300) heartRate?: number;
  @IsOptional() @IsNumber() @Min(30) @Max(300) systolic?: number;
  @IsOptional() @IsNumber() @Min(10) @Max(200) diastolic?: number;
}

export class HealthRecordDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsMongoId({ each: true })
  careTeamIds?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  medicalHistory?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  allergies?: string[];
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  medications?: string[];
  @IsOptional() @ValidateNested() @Type(() => VitalsDto) vitals?: VitalsDto;
}

export class AssistantRunDto {
  @IsIn(ALL_TOOLS) tool: AssistantTool;
  @IsOptional() @IsString() @MaxLength(4000) query?: string;
  @IsOptional() @IsMongoId() specialtyId?: string;
  @IsOptional() @IsMongoId() doctorId?: string;
  @IsOptional() @IsMongoId() appointmentId?: string;
  @IsOptional() @IsMongoId() orderId?: string;
  @IsOptional() @IsMongoId() planId?: string;
  @IsOptional() @IsMongoId() draftId?: string;
  @IsOptional() @IsMongoId() patientId?: string;
  @IsOptional() @IsMongoId() reviewerId?: string;
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date?: string;
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/)
  timeSlot?: string;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
  @IsOptional() @IsBoolean() confirmed?: boolean;
  @IsOptional()
  @ValidateNested()
  @Type(() => SymptomsDto)
  symptoms?: SymptomsDto;
  @IsOptional() @IsNumber() @Min(1) @Max(500) weightKg?: number;
  @IsOptional() @IsNumber() @Min(30) @Max(250) heightCm?: number;
  @IsOptional() @IsInt() @Min(0) @Max(120) age?: number;
  @IsOptional() @IsDateString() remindAt?: string;
}

export class ReviewDecisionDto {
  @IsIn(['approved', 'rejected']) decision: 'approved' | 'rejected';
  @IsString() @MaxLength(1000) note: string;
}

export class FacilityDto {
  @IsString() @MaxLength(200) name: string;
  @IsString() @MaxLength(500) address: string;
  @IsArray()
  @ArrayMaxSize(30)
  @IsMongoId({ each: true })
  specialtyIds: string[];
  @IsBoolean() active: boolean;
}

export class SpecialtyRoutingDto {
  @IsString() @MaxLength(100) phrase: string;
  @IsMongoId() specialtyId: string;
  @IsString() @Matches(/^https:\/\/[^\s]+$/) @MaxLength(1000) sourceUrl: string;
  @IsBoolean() active: boolean;
}
