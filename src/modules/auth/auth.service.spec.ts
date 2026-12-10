import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { hashRefreshToken } from '../../utils/refresh-token';
import { AuthService } from './auth.service';
import { UserRole } from '../../enums/user-role.enum';
import { UserStatus } from '../../enums/user-status.enum';

describe('AuthService', () => {
  const userId = new Types.ObjectId();
  const jwtUtilService = {
    signAccessToken: jest.fn().mockReturnValue('access-token'),
    signRefreshToken: jest.fn().mockReturnValue('refresh-token'),
    verifyRefreshToken: jest.fn(),
  };
  const save = jest.fn();
  const userModel = Object.assign(
    jest.fn(() => ({ save })),
    {
      findOne: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      updateOne: jest.fn(),
      collection: { findOne: jest.fn().mockResolvedValue(null) },
    },
  );
  const service = new AuthService(userModel as never, jwtUtilService as never);

  beforeEach(() => {
    jest.clearAllMocks();
    save.mockResolvedValue({
      _id: userId,
      name: 'Customer',
      email: 'customer@example.com',
      phone: '+84901234567',
      role: UserRole.CUSTOMER,
      status: UserStatus.ACTIVE,
    });
    userModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });
  });

  it('always assigns the customer role during public registration', async () => {
    await service.register({
      name: 'Customer',
      email: 'customer@example.com',
      phone: '+84901234567',
      password: 'secure-password',
    });

    expect(userModel).toHaveBeenCalledWith(
      expect.objectContaining({
        role: UserRole.CUSTOMER,
        status: UserStatus.ACTIVE,
      }),
    );
  });

  it('rejects login for inactive accounts', async () => {
    const password = await bcrypt.hash('secure-password', 12);
    userModel.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: userId,
        email: 'customer@example.com',
        password,
        status: UserStatus.INACTIVE,
      }),
    });

    await expect(
      service.login({
        email: 'customer@example.com',
        password: 'secure-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('allows only one concurrent refresh-token rotation', async () => {
    const currentRefreshToken = 'current-refresh-token';
    const refreshTokenHash = hashRefreshToken(currentRefreshToken);
    jwtUtilService.verifyRefreshToken.mockReturnValue({
      sub: userId.toString(),
    });
    userModel.findById.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: userId,
          name: 'Customer',
          email: 'customer@example.com',
          role: UserRole.CUSTOMER,
          status: UserStatus.ACTIVE,
          refreshToken: refreshTokenHash,
        }),
      }),
    });
    userModel.updateOne
      .mockResolvedValueOnce({ modifiedCount: 1 })
      .mockResolvedValueOnce({ modifiedCount: 0 });

    const results = await Promise.allSettled([
      service.refreshToken(currentRefreshToken),
      service.refreshToken(currentRefreshToken),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
    expect(userModel.updateOne).toHaveBeenCalledTimes(2);
  });
  it('M06 does not report a temporary database outage as invalid credentials', async () => {
    jwtUtilService.verifyRefreshToken.mockReturnValue({
      sub: userId.toString(),
    });
    userModel.findById.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest
          .fn()
          .mockRejectedValue(new Error('Database temporarily unavailable')),
      }),
    });
    await expect(service.refreshToken('signed-refresh')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
  it('H02 keeps invalid token signatures as 401 without consulting the database', async () => {
    jwtUtilService.verifyRefreshToken.mockImplementationOnce(() => {
      throw new Error('Invalid signature');
    });
    await expect(service.refreshToken('forged-refresh')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(userModel.findById).not.toHaveBeenCalled();
  });
});
