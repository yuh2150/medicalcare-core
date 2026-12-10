import { SymptomsDto } from './assistant.dto';

export const RED_FLAG_FIELDS = [
  'severeBreathingDifficulty',
  'chestPain',
  'strokeSigns',
  'unconscious',
  'severeBleeding',
] as const;
export const HEALTH_SOURCES = [
  'https://www.nhs.uk/symptoms/shortness-of-breath/',
  'https://www.nhs.uk/symptoms/chest-pain/',
  'https://www.nhs.uk/conditions/stroke/symptoms/',
];

/** Conservative intake routing only. Absence of these flags never establishes low risk. */
export function assessSymptoms(symptoms?: SymptomsDto) {
  const positive = RED_FLAG_FIELDS.filter((key) => symptoms?.[key] === true);
  const missing = RED_FLAG_FIELDS.filter(
    (key) => typeof symptoms?.[key] !== 'boolean',
  );
  const text = (symptoms?.description ?? '').normalize('NFC').toLowerCase();
  // Lexical matches only escalate. They never clear a structured positive answer.
  const lexicalConcern =
    /đau ngực|khó thở|đột quỵ|bất tỉnh|chảy máu nhiều|chest pain|cannot breathe|stroke|unconscious/.test(
      text,
    );
  const emergency = positive.length > 0 || lexicalConcern;
  return {
    urgency: emergency
      ? 'emergency'
      : missing.length || !symptoms?.description.trim()
        ? 'needs_information'
        : 'clinician_assessment_required',
    positiveRedFlags: positive,
    unansweredRedFlags: missing,
    requiresClinicianReview: true,
    message: emergency
      ? 'Có dấu hiệu cần cấp cứu. Hãy tìm trợ giúp y tế khẩn cấp ngay; không chờ đặt lịch trực tuyến.'
      : 'Chưa thể loại trừ bệnh nghiêm trọng. Cần nhân viên y tế đánh giá, đặc biệt khi triệu chứng tăng hoặc xuất hiện dấu hiệu mới.',
    sources: HEALTH_SOURCES,
  };
}

export function adultBmi(weightKg: number, heightCm: number, age: number) {
  const value = weightKg / (heightCm / 100) ** 2;
  return {
    value: Number(value.toFixed(2)),
    unit: 'kg/m²',
    category:
      age < 20
        ? 'requires_age_specific_assessment'
        : value < 18.5
          ? 'underweight'
          : value < 25
            ? 'healthy_weight'
            : value < 30
              ? 'overweight'
              : 'obesity',
    message:
      'BMI là chỉ số sàng lọc, cần được đánh giá cùng tình trạng sức khỏe; không phải chẩn đoán.',
    source: 'https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html',
  };
}
