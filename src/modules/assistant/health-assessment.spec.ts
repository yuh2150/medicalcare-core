import { adultBmi, assessSymptoms, RED_FLAG_FIELDS } from './health-assessment';

describe('health intake', () => {
  it.each(RED_FLAG_FIELDS)(
    'escalates a positive %s even with mild description',
    (key) => {
      expect(
        assessSymptoms({ description: 'mild discomfort', [key]: true }).urgency,
      ).toBe('emergency');
    },
  );
  it('keeps missing answers unknown', () => {
    expect(assessSymptoms({ description: 'headache' }).urgency).toBe(
      'needs_information',
    );
  });
  it('never equates negative flags with low risk', () => {
    expect(
      assessSymptoms({
        description: 'headache',
        severeBreathingDifficulty: false,
        chestPain: false,
        strokeSigns: false,
        unconscious: false,
        severeBleeding: false,
      }).urgency,
    ).toBe('clinician_assessment_required');
  });
  it('escalates Vietnamese free text', () => {
    expect(assessSymptoms({ description: 'đau ngực và khó thở' }).urgency).toBe(
      'emergency',
    );
  });
  it.each([
    [18.49, 'underweight'],
    [18.5, 'healthy_weight'],
    [24.99, 'healthy_weight'],
    [25, 'overweight'],
    [30, 'obesity'],
  ])('classifies unrounded BMI %s', (weight, category) => {
    expect(adultBmi(Number(weight), 100, 20).category).toBe(category);
  });
  it('does not apply adult cutoffs to children', () => {
    expect(adultBmi(70, 170, 12).category).toBe(
      'requires_age_specific_assessment',
    );
  });
});
