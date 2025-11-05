import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import { WorkScheduleDto } from '../create-doctor.dto';

@ValidatorConstraint({ async: false })
export class IsValidScheduleConstraint implements ValidatorConstraintInterface {
  validate(schedules: WorkScheduleDto[], args: ValidationArguments) {
    if (!schedules || !Array.isArray(schedules)) {
      return true; // Let other validations handle this
    }

    // Kiểm tra không có ngày trùng lặp
    const uniqueDays = new Set(schedules.map(s => s.dayOfWeek));
    if (uniqueDays.size !== schedules.length) {
      return false;
    }

    // Kiểm tra logic thời gian
    for (const schedule of schedules) {
      const startTime = this.parseTime(schedule.startTime);
      const endTime = this.parseTime(schedule.endTime);
      
      // Kiểm tra giờ kết thúc phải sau giờ bắt đầu
      if (endTime <= startTime) {
        return false;
      }

      // Kiểm tra thời gian làm việc hợp lý (ít nhất 1 giờ, tối đa 12 giờ)
      const workingHours = (endTime - startTime) / (60 * 60 * 1000);
      if (workingHours < 1 || workingHours > 12) {
        return false;
      }
    }

    return true;
  }

  private parseTime(timeString: string): number {
    if (!timeString || typeof timeString !== 'string') {
      return 0;
    }
    const [hours, minutes] = timeString.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) {
      return 0;
    }
    return hours * 60 * 60 * 1000 + minutes * 60 * 1000;
  }

  defaultMessage(args: ValidationArguments) {
    return 'Lịch làm việc không hợp lệ: không được trùng ngày, giờ kết thúc phải sau giờ bắt đầu, và thời gian làm việc phải từ 1-12 giờ/ngày';
  }
}

export function IsValidSchedule(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsValidScheduleConstraint,
    });
  };
}

@ValidatorConstraint({ async: false })
export class IsValidPhoneNumberConstraint implements ValidatorConstraintInterface {
  validate(phone: string, args: ValidationArguments) {
    if (!phone) return true; // Let other validations handle required

    // Định dạng số điện thoại Việt Nam
    const phoneRegex = /^(\+84|84|0)([3|5|7|8|9])+([0-9]{8})$/;
    return phoneRegex.test(phone);
  }

  defaultMessage(args: ValidationArguments) {
    return 'Số điện thoại phải đúng định dạng Việt Nam (VD: +84901234567, 0901234567)';
  }
}

export function IsVietnamesePhone(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsValidPhoneNumberConstraint,
    });
  };
}
