import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserModel, IUser } from '../users/user.model';
import { UnauthorizedError, BadRequestError } from '../../core/errors/custom.error';

export class AuthService {
  static async signup(email: string, passwordRaw: string): Promise<IUser> {
    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      throw new BadRequestError('Email already in use');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(passwordRaw, salt);

    const user = await UserModel.create({
      email,
      passwordHash,
      role: 'user', // default role
    });

    return user;
  }

  static async login(email: string, passwordRaw: string) {
    const user = await UserModel.findOne({ email });
    if (!user) {
      throw new UnauthorizedError('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(passwordRaw, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid credentials');
    }

    const accessToken = this.generateAccessToken(user.id, user.role);
    const refreshToken = this.generateRefreshToken(user.id);

    return { user, accessToken, refreshToken };
  }

  static async refresh(token: string) {
    try {
      const secret = process.env.JWT_REFRESH_SECRET || 'super_secret_refresh_key';
      const decoded = jwt.verify(token, secret) as { userId: string };
      
      const user = await UserModel.findById(decoded.userId);
      if (!user) {
        throw new UnauthorizedError('User not found');
      }

      const accessToken = this.generateAccessToken(user.id, user.role);
      const refreshToken = this.generateRefreshToken(user.id);

      return { accessToken, refreshToken };
    } catch (error) {
      throw new UnauthorizedError('Invalid refresh token');
    }
  }

  private static generateAccessToken(userId: string, role: string): string {
    const secret = process.env.JWT_SECRET || 'super_secret_jwt_key';
    return jwt.sign({ userId, role }, secret, { expiresIn: '15m' });
  }

  private static generateRefreshToken(userId: string): string {
    const secret = process.env.JWT_REFRESH_SECRET || 'super_secret_refresh_key';
    return jwt.sign({ userId }, secret, { expiresIn: '7d' });
  }
}
