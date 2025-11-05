// Main DTOs
export { 
  CreateDoctorDto, 
  AcademicTitle, 
  AcademicDegree, 
  WorkScheduleDto,
  MembershipDto,
  EducationDto,
  ExpertiseDto 
} from './create-doctor.dto';
export { UpdateDoctorDto } from './update-doctor.dto';

// Query DTOs
export { 
  GetDoctorsQueryDto, 
  DoctorResponseDto, 
  DoctorsListResponseDto 
} from './query-doctor.dto';

// Availability DTOs
export { 
  GetDoctorAvailabilityDto,
  TimeSlotDto,
  DoctorAvailabilityResponseDto,
  BulkDoctorAvailabilityDto
} from './doctor-availability.dto';
