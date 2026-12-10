import { spawnSync } from 'child_process';
import { resolve } from 'path';

describe('R01 schema email validation', () => {
  it('accepts long valid email/TLD values and rejects invalid values within a bounded child process', () => {
    const script = `require('reflect-metadata');const assert=require('assert/strict'),mongoose=require('mongoose');const {UserSchema}=require('./src/modules/users/schemas/user.schema.ts');const {DoctorSchema}=require('./src/modules/doctors/schemas/doctor.schema.ts');const User=mongoose.model('EmailRegressionUser',UserSchema),Doctor=mongoose.model('EmailRegressionDoctor',DoctorSchema);const base={name:'Regression',phone:'+84901234567',password:'StrongPassword123!',role:'customer',status:'active',specialtyId:new mongoose.Types.ObjectId(),academicTitle:'Bác sĩ',academicDegree:'Bác sĩ Y khoa'};for(const Model of [User,Doctor]){for(const email of ['a'.repeat(60)+'@audit.invalid','patient-with-hyphens@healthcare.technology'])assert.equal(new Model({...base,email}).validateSync(),undefined);for(const email of ['a'.repeat(60)+'@invalid','a'.repeat(60)+'@audit..invalid'])assert(new Model({...base,email}).validateSync());}console.log('email validation passed');`;
    const result = spawnSync(
      process.execPath,
      ['-r', 'ts-node/register/transpile-only', '-e', script],
      { cwd: resolve(__dirname, '../../..'), encoding: 'utf8', timeout: 10000 },
    );
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('email validation passed');
  }, 15000);
});
