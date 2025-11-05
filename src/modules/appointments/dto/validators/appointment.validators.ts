import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

@ValidatorConstraint({ async: false })
export class IsNotPastDateConstraint implements ValidatorConstraintInterface {
  validate(dateString: string, args: ValidationArguments) {
    const appointmentDate = new Date(dateString);
    const now = new Date();
    
    // Cho phép đặt lịch hẹn ít nhất 30 phút từ thời điểm hiện tại
    const minimumTime = new Date(now.getTime() + 30 * 60 * 1000);
    
    return appointmentDate >= minimumTime;
  }

  defaultMessage(args: ValidationArguments) {
    return 'Thời gian hẹn phải ít nhất 30 phút sau thời điểm hiện tại';
  }
}

export function IsNotPastDate(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsNotPastDateConstraint,
    });
  };
}

@ValidatorConstraint({ async: false })
export class IsBusinessHoursConstraint implements ValidatorConstraintInterface {
  validate(dateString: string, args: ValidationArguments) {
    const appointmentDate = new Date(dateString);
    const hour = appointmentDate.getHours();
    const dayOfWeek = appointmentDate.getDay();
    
    // Kiểm tra ngày làm việc (Thứ 2 - Thứ 6: 1-5, Thứ 7: 6)
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 6;
    
    // Kiểm tra giờ làm việc (8:00 - 17:00)
    const isBusinessHour = hour >= 8 && hour < 17;
    
    return isWeekday && isBusinessHour;
  }

  defaultMessage(args: ValidationArguments) {
    return 'Cuộc hẹn phải trong giờ làm việc (8:00-17:00, Thứ 2 - Thứ 7)';
  }
}

export function IsBusinessHours(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsBusinessHoursConstraint,
    });
  };
}
